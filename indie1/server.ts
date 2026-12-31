import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  checkAndRecordMessageModeration,
  evaluateMessageContent,
  getModerationStatus,
  syncCustomModerationTerms,
} from './src/server/moderationEngine.ts';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;

const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId });

const adminAuth = getAuth(adminApp);

const BOOTSTRAPPED_OWNER_EMAILS = new Set([
  'kevinmireku45@gmail.com',
  'kvnmireku@gmail.com',
]);

interface AuthedRequest extends Request {
  decodedToken?: DecodedIdToken;
  rawIdToken?: string;
}

async function requireVerifiedAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token missing.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Please verify your email address before messaging.' });
      return;
    }
    req.decodedToken = decoded;
    req.rawIdToken = token;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

async function checkIsAdminModerator(decoded: DecodedIdToken, rawIdToken: string): Promise<boolean> {
  const email = (decoded.email || '').toLowerCase();
  if (decoded.email_verified && BOOTSTRAPPED_OWNER_EMAILS.has(email)) {
    return true;
  }
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(decoded.uid)}`;
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${rawIdToken}` },
    });
    if (!resp.ok) return false;
    const data = (await resp.json()) as {
      fields?: {
        role?: { stringValue?: string };
        status?: { stringValue?: string };
      };
    };
    const role = data.fields?.role?.stringValue || 'moderator';
    const status = data.fields?.status?.stringValue || 'active';
    return status === 'active' && (role === 'owner' || role === 'moderator');
  } catch {
    return false;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  // Lightweight security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Server-side message moderation & rate-limit validation
  app.post('/api/messages/moderate', requireVerifiedAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.decodedToken?.uid;
    if (!uid) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const text = req.body?.text;
    if (typeof text !== 'string') {
      res.status(400).json({ error: 'Message text must be a string.' });
      return;
    }
    const result = checkAndRecordMessageModeration(uid, text);
    if (!result.allowed) {
      res.status(result.rateLimited ? 429 : 200).json(result);
      return;
    }
    res.json(result);
  });

  // Admin-only: sync custom prohibited dictionary terms from Firestore
  app.post(
    '/api/moderation/dictionary/sync',
    requireVerifiedAuth,
    async (req: AuthedRequest, res: Response) => {
      const decoded = req.decodedToken;
      const rawToken = req.rawIdToken;
      if (!decoded || !rawToken) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const allowed = await checkIsAdminModerator(decoded, rawToken);
      if (!allowed) {
        res.status(403).json({ error: 'Only Owners and Game Moderators can update the moderation dictionary.' });
        return;
      }
      const terms = req.body?.terms;
      if (!Array.isArray(terms)) {
        res.status(400).json({ error: 'Invalid terms list.' });
        return;
      }
      const result = syncCustomModerationTerms(terms);
      res.json(result);
    }
  );

  // Admin-only: dictionary status summary (never returns actual terms list publicly)
  app.get(
    '/api/moderation/dictionary/status',
    requireVerifiedAuth,
    async (req: AuthedRequest, res: Response) => {
      const decoded = req.decodedToken;
      const rawToken = req.rawIdToken;
      if (!decoded || !rawToken) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const allowed = await checkIsAdminModerator(decoded, rawToken);
      if (!allowed) {
        res.status(403).json({ error: 'Administrator permission required.' });
        return;
      }
      res.json(getModerationStatus());
    }
  );

  // Admin-only: dry-run test phrase against the active moderation filter
  app.post(
    '/api/moderation/dictionary/test',
    requireVerifiedAuth,
    async (req: AuthedRequest, res: Response) => {
      const decoded = req.decodedToken;
      const rawToken = req.rawIdToken;
      if (!decoded || !rawToken) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const allowed = await checkIsAdminModerator(decoded, rawToken);
      if (!allowed) {
        res.status(403).json({ error: 'Administrator permission required.' });
        return;
      }
      const text = req.body?.text;
      if (typeof text !== 'string') {
        res.status(400).json({ error: 'Text must be a string.' });
        return;
      }
      res.json(evaluateMessageContent(text));
    }
  );

  // Block unknown /api routes with clean JSON 404
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Indie server running on http://localhost:${port}`);
  });
}

void startServer();
