import fs from 'node:fs';
import path from 'node:path';

export type ModerationCategory =
  | 'profanity'
  | 'insult'
  | 'slur'
  | 'harassment'
  | 'threat'
  | 'spam';

export type ModerationSeverity = 'none' | 'mild' | 'severe';

export interface CustomModerationTerm {
  id: string;
  term: string;
  category: ModerationCategory;
  severity: 'mild' | 'severe';
  matchMode: 'word' | 'phrase';
  enabled: boolean;
}

export interface ModerationCheckResult {
  allowed: boolean;
  sanitizedText?: string;
  warning?: string;
  severity: ModerationSeverity;
  category?: ModerationCategory;
  eventCode?: string;
  retryAfterMs?: number;
  rateLimited?: boolean;
}

interface InternalRule {
  normalized: string;
  collapsed: string;
  category: ModerationCategory;
  severity: 'mild' | 'severe';
  matchMode: 'word' | 'phrase';
}

// Server-side base dictionary — NEVER exported to or imported by browser code.
const BASE_RULES: readonly { term: string; category: ModerationCategory; severity: 'mild' | 'severe'; matchMode: 'word' | 'phrase' }[] = [
  // Profanity
  { term: 'fuck', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'fucker', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'fucking', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'motherfucker', category: 'profanity', severity: 'severe', matchMode: 'word' },
  { term: 'shit', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'bullshit', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'bitch', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'bastard', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'asshole', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'dickhead', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'dumbass', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'dipshit', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'shithead', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'cunt', category: 'profanity', severity: 'severe', matchMode: 'word' },
  { term: 'cocksucker', category: 'profanity', severity: 'severe', matchMode: 'word' },
  { term: 'stfu', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'gtfo', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'wanker', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'twat', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'prick', category: 'profanity', severity: 'mild', matchMode: 'word' },
  { term: 'slut', category: 'insult', severity: 'severe', matchMode: 'word' },
  { term: 'whore', category: 'insult', severity: 'severe', matchMode: 'word' },

  // Insults & Harassment
  { term: 'idiot', category: 'insult', severity: 'mild', matchMode: 'word' },
  { term: 'moron', category: 'insult', severity: 'mild', matchMode: 'word' },
  { term: 'loser', category: 'insult', severity: 'mild', matchMode: 'word' },
  { term: 'pathetic', category: 'insult', severity: 'mild', matchMode: 'word' },
  { term: 'trash player', category: 'harassment', severity: 'mild', matchMode: 'phrase' },
  { term: 'you are worthless', category: 'harassment', severity: 'severe', matchMode: 'phrase' },
  { term: 'youre worthless', category: 'harassment', severity: 'severe', matchMode: 'phrase' },
  { term: 'nobody likes you', category: 'harassment', severity: 'severe', matchMode: 'phrase' },
  { term: 'shut up idiot', category: 'harassment', severity: 'mild', matchMode: 'phrase' },
  { term: 'get a life', category: 'harassment', severity: 'mild', matchMode: 'phrase' },
  { term: 'go away freak', category: 'harassment', severity: 'mild', matchMode: 'phrase' },
  { term: 'scumbag', category: 'insult', severity: 'mild', matchMode: 'word' },
  { term: 'creep', category: 'insult', severity: 'mild', matchMode: 'word' },

  // Slurs & Hate Speech
  { term: 'nigger', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'nigga', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'faggot', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'fag', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'retard', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'retarded', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'kike', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'chink', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'spic', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'tranny', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'wetback', category: 'slur', severity: 'severe', matchMode: 'word' },
  { term: 'dyke', category: 'slur', severity: 'severe', matchMode: 'word' },

  // Threats & Self-Harm Encouragement
  { term: 'kill yourself', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'kys', category: 'threat', severity: 'severe', matchMode: 'word' },
  { term: 'i will kill you', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'im going to kill you', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'gonna kill you', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'i will hurt you', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'i will find you', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'hope you die', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'go die', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'dox you', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'swat you', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'beat you up', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'stab you', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'shoot you', category: 'threat', severity: 'severe', matchMode: 'phrase' },
  { term: 'hang yourself', category: 'threat', severity: 'severe', matchMode: 'phrase' },
];

// Harmless words that must not be accidentally flagged by substring checks.
const SAFE_WORDS = new Set<string>([
  'classic', 'class', 'pass', 'grass', 'bass', 'mass', 'glass', 'brass',
  'assassin', 'assistant', 'assist', 'assumption', 'assume', 'passion',
  'compass', 'embassy', 'embarrass', 'scunthorpe', 'button', 'butter',
  'flutter', 'mutter', 'shutter', 'cutter', 'gutter', 'clutter',
  'document', 'title', 'shell', 'shift', 'shirt', 'shot', 'shut',
  'cockpit', 'peacock', 'hancock', 'spicy', 'spiced', 'spice', 'spicey',
  'canal', 'peninsula', 'analysis', 'analytics', 'analyst', 'analog',
  'therapist', 'grape', 'scraped', 'scrape', 'scrap', 'bigger', 'digger',
  'trigger', 'snicker', 'snigger', 'knight', 'night', 'tight', 'right',
  'fight', 'light', 'bright', 'push', 'bush', 'fish', 'dish', 'wish',
  'hello', 'world', 'indie', 'blip', 'pixel', 'asset', 'assets', 'passcode',
  'fudge', 'sheet', 'flick', 'duck', 'ship', 'itch', 'witch', 'pitch',
  'stitch', 'switch', 'ditch', 'rich', 'which', 'sandwich', 'spaghetti',
  'mishit', 'shiitake', 'scuba', 'dicer', 'diced', 'dice', 'prickly',
  'cocktail', 'shuttle', 'shatter', 'creeper', 'creepily', 'retardant',
]);

// Common leetspeak / symbol substitutions
const CHAR_MAP: Record<string, string> = {
  '@': 'a',
  '4': 'a',
  '8': 'b',
  '(': 'c',
  '3': 'e',
  '6': 'g',
  '9': 'g',
  '1': 'i',
  '!': 'i',
  '|': 'i',
  '0': 'o',
  '5': 's',
  '$': 's',
  '7': 't',
  '+': 't',
  '2': 'z',
};

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DICT_FILE = path.join(DATA_DIR, 'moderation-terms.json');

let customTerms: CustomModerationTerm[] = [];
let compiledRules: InternalRule[] = [];
let lastSyncedAt = '';

// In-memory sliding-window rate limits per user UID
const messageTimestamps = new Map<string, number[]>();
const violationTimestamps = new Map<string, number[]>();

const MAX_MESSAGES_PER_MIN = 18;
const MIN_COOLDOWN_MS = 650;
const MAX_VIOLATIONS_PER_5MIN = 5;
const VIOLATION_COOLDOWN_MS = 60_000;

function stripInvisibleChars(input: string): string {
  // Remove zero-width, soft hyphen, bidi override, and non-printable control chars (keep newline/tab)
  return input
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

function normalizeToken(input: string): string {
  const nfkd = input.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  let out = '';
  for (const ch of nfkd.toLowerCase()) {
    out += CHAR_MAP[ch] ?? ch;
  }
  return out;
}

function collapseRepeats(input: string): string {
  return input.replace(/([a-z])\1{2,}/g, '$1$1');
}

function collapseAllRepeats(input: string): string {
  return input.replace(/([a-z])\1+/g, '$1');
}

function toInternalRule(item: {
  term: string;
  category: ModerationCategory;
  severity: 'mild' | 'severe';
  matchMode: 'word' | 'phrase';
}): InternalRule | null {
  const normalized = normalizeToken(item.term)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized || normalized.length < 2) return null;
  const compact = normalized.replace(/\s+/g, '');
  return {
    normalized,
    collapsed: collapseAllRepeats(compact),
    category: item.category,
    severity: item.severity,
    matchMode: item.matchMode,
  };
}

function rebuildRules(): void {
  const next: InternalRule[] = [];
  for (const r of BASE_RULES) {
    const built = toInternalRule(r);
    if (built) next.push(built);
  }
  for (const c of customTerms) {
    if (!c.enabled) continue;
    const built = toInternalRule(c);
    if (built) next.push(built);
  }
  compiledRules = next;
}

function loadPersistedTerms(): void {
  try {
    if (fs.existsSync(DICT_FILE)) {
      const raw = fs.readFileSync(DICT_FILE, 'utf8');
      const parsed = JSON.parse(raw) as { terms?: CustomModerationTerm[]; syncedAt?: string };
      if (Array.isArray(parsed.terms)) {
        customTerms = parsed.terms.filter(isValidCustomTerm).slice(0, 300);
        lastSyncedAt = typeof parsed.syncedAt === 'string' ? parsed.syncedAt : '';
      }
    }
  } catch {
    customTerms = [];
  }
  rebuildRules();
}

function isValidCustomTerm(val: unknown): val is CustomModerationTerm {
  if (!val || typeof val !== 'object') return false;
  const v = val as Record<string, unknown>;
  const validCategories: ModerationCategory[] = [
    'profanity', 'insult', 'slur', 'harassment', 'threat', 'spam',
  ];
  return (
    typeof v.id === 'string' && v.id.length > 0 && v.id.length <= 128 &&
    typeof v.term === 'string' && v.term.trim().length >= 2 && v.term.trim().length <= 80 &&
    validCategories.includes(v.category as ModerationCategory) &&
    (v.severity === 'mild' || v.severity === 'severe') &&
    (v.matchMode === 'word' || v.matchMode === 'phrase') &&
    typeof v.enabled === 'boolean'
  );
}

loadPersistedTerms();

export function syncCustomModerationTerms(terms: unknown[]): { count: number; syncedAt: string } {
  const cleaned = terms.filter(isValidCustomTerm).slice(0, 300);
  customTerms = cleaned;
  lastSyncedAt = new Date().toISOString();
  rebuildRules();

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(
      DICT_FILE,
      JSON.stringify({ terms: customTerms, syncedAt: lastSyncedAt }, null, 2),
      'utf8'
    );
  } catch {
    // Keep in-memory dictionary even if disk write fails in read-only env
  }

  return { count: customTerms.length, syncedAt: lastSyncedAt };
}

export function getModerationStatus(): {
  baseTermsCount: number;
  customTermsCount: number;
  enabledCustomCount: number;
  lastSyncedAt: string;
} {
  return {
    baseTermsCount: BASE_RULES.length,
    customTermsCount: customTerms.length,
    enabledCustomCount: customTerms.filter((t) => t.enabled).length,
    lastSyncedAt,
  };
}

function buildSpacedBypassWords(rawTokens: string[]): string[] {
  // Detect patterns like "f u c k" or "s.h.i.t" (runs of 1-letter tokens)
  const joined: string[] = [];
  let run = '';
  for (const tok of rawTokens) {
    if (tok.length === 1 && /^[a-z]$/.test(tok)) {
      run += tok;
    } else {
      if (run.length >= 3) joined.push(run);
      run = '';
    }
  }
  if (run.length >= 3) joined.push(run);
  return joined;
}

function containsSuspiciousInjection(text: string): boolean {
  return /<\s*(script|iframe|object|embed|svg|img\s+[^>]*on\w+=)|javascript\s*:/i.test(text);
}

export function evaluateMessageContent(rawText: string): {
  allowed: boolean;
  sanitizedText: string;
  severity: ModerationSeverity;
  category?: ModerationCategory;
  warning?: string;
} {
  const cleaned = stripInvisibleChars(rawText).replace(/\r\n/g, '\n').trim();
  if (!cleaned) {
    return {
      allowed: false,
      sanitizedText: '',
      severity: 'none',
      warning: 'Please enter a message before sending.',
    };
  }
  if (cleaned.length > 1000) {
    return {
      allowed: false,
      sanitizedText: '',
      severity: 'none',
      warning: 'Messages must be 1,000 characters or fewer.',
    };
  }
  if (containsSuspiciousInjection(cleaned)) {
    return {
      allowed: false,
      sanitizedText: '',
      severity: 'severe',
      category: 'spam',
      warning:
        "Blip: For everyone's safety, scripts or unsafe links aren't allowed in messages. Please rewrite it.",
    };
  }

  // Build normalized views for robust bypass detection without false positives
  const normalizedRaw = normalizeToken(cleaned);
  // Keep alphanumeric tokens separated by whitespace
  const spacedOnly = normalizedRaw.replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  const tokens = spacedOnly ? spacedOnly.split(' ') : [];

  // Rejoin dotted/symbol-separated single letters inside words (e.g. f.u.c.k -> fuck, s-h-i-t -> shit)
  const symbolJoinedTokens = cleaned
    .split(/\s+/)
    .map((chunk) => normalizeToken(chunk).replace(/[^a-z0-9]/g, ''))
    .filter(Boolean);

  // Detect spaced-out letter sequences ("f u c k")
  const spacedRuns = buildSpacedBypassWords(tokens);

  // Collect asterisk-masked chunks (e.g. f*ck, sh*t, b*t*c*h) where '*' may mask a letter or act as a separator
  const wildcardRegexes: RegExp[] = [];
  for (const rawChunk of cleaned.split(/\s+/)) {
    const trimmed = rawChunk.replace(/^[^a-z0-9*]+|[^a-z0-9*]+$/gi, '');
    if (!trimmed.includes('*')) continue;
    const normWild = normalizeToken(trimmed).replace(/[^a-z0-9*]/g, '');
    const letterCount = normWild.replace(/\*/g, '').length;
    if (letterCount < 2 || letterCount < normWild.length * 0.4) continue;
    const pattern = normWild
      .split('*')
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('[a-z0-9]?');
    try {
      wildcardRegexes.push(new RegExp(`^${pattern}$`, 'i'));
    } catch {
      // Ignore malformed chunk
    }
  }

  // Candidate single words to match against word-level rules
  const wordCandidates = new Set<string>();
  const addCandidate = (w: string) => {
    if (!w) return;
    const lower = w.toLowerCase();
    // Skip harmless allowlisted words
    if (SAFE_WORDS.has(lower)) return;
    wordCandidates.add(lower);
    wordCandidates.add(collapseRepeats(lower));
    wordCandidates.add(collapseAllRepeats(lower));
  };

  for (const t of tokens) addCandidate(t);
  for (const t of symbolJoinedTokens) addCandidate(t);
  for (const r of spacedRuns) addCandidate(r);

  // Compact phrase string (single spaces, repeats collapsed to max 2)
  const phraseNormalized = tokens
    .map((t) => (SAFE_WORDS.has(t) ? t : collapseRepeats(t)))
    .join(' ');
  const phraseCollapsed = tokens
    .map((t) => (SAFE_WORDS.has(t) ? t : collapseAllRepeats(t)))
    .join(' ');
  const fullCompactNoSpace = collapseAllRepeats(
    spacedRuns.join(' ') + ' ' + symbolJoinedTokens.join('')
  );

  for (const rule of compiledRules) {
    if (rule.matchMode === 'phrase') {
      const ruleWords = rule.normalized.split(' ');
      const ruleCollapsed = ruleWords.map((w) => collapseAllRepeats(w)).join(' ');
      if (
        phraseNormalized.includes(rule.normalized) ||
        phraseCollapsed.includes(ruleCollapsed) ||
        spacedOnly.includes(rule.normalized)
      ) {
        return {
          allowed: false,
          sanitizedText: '',
          severity: rule.severity,
          category: rule.category,
          warning:
            rule.category === 'threat'
              ? "Blip: Let's keep Indie safe and welcoming! Threatening language isn't allowed here. Please rewrite your message."
              : "Blip: Let's keep Indie friendly! Your message contains language that isn't allowed. Please rewrite it.",
        };
      }
    } else {
      // Exact word match on normalized / symbol-joined / spaced-run / repeat-collapsed tokens
      const ruleCompact = rule.normalized.replace(/\s+/g, '');
      const ruleNoRepeat = rule.collapsed;
      const matchedWildcard =
        ruleCompact.length >= 4 &&
        wildcardRegexes.some((rx) => rx.test(ruleCompact) || rx.test(ruleNoRepeat));
      if (
        wordCandidates.has(ruleCompact) ||
        wordCandidates.has(ruleNoRepeat) ||
        matchedWildcard
      ) {
        return {
          allowed: false,
          sanitizedText: '',
          severity: rule.severity,
          category: rule.category,
          warning:
            rule.category === 'slur' || rule.category === 'threat'
              ? "Blip: Let's keep Indie safe and respectful! Your message contains language that isn't allowed. Please rewrite it."
              : "Blip: Let's keep Indie friendly! Your message contains language that isn't allowed. Please rewrite it.",
        };
      }

      // Catch extreme obfuscation where a severe word (>= 4 chars) is glued with separators inside a non-safe token
      if (ruleCompact.length >= 4 && rule.severity === 'severe') {
        for (const tok of symbolJoinedTokens) {
          if (SAFE_WORDS.has(tok) || SAFE_WORDS.has(collapseAllRepeats(tok))) continue;
          if (tok.includes(ruleCompact) || collapseAllRepeats(tok).includes(ruleNoRepeat)) {
            return {
              allowed: false,
              sanitizedText: '',
              severity: rule.severity,
              category: rule.category,
              warning:
                "Blip: Let's keep Indie safe and respectful! Your message contains language that isn't allowed. Please rewrite it.",
            };
          }
        }
        if (spacedRuns.some((run) => run.includes(ruleNoRepeat)) && fullCompactNoSpace.includes(ruleNoRepeat)) {
          return {
            allowed: false,
            sanitizedText: '',
            severity: rule.severity,
            category: rule.category,
            warning:
              "Blip: Let's keep Indie safe and respectful! Your message contains language that isn't allowed. Please rewrite it.",
          };
        }
      }
    }
  }

  return {
    allowed: true,
    sanitizedText: cleaned,
    severity: 'none',
  };
}

export function checkAndRecordMessageModeration(uid: string, rawText: string): ModerationCheckResult {
  const now = Date.now();

  // Check violation cooldown
  const recentViolations = (violationTimestamps.get(uid) ?? []).filter(
    (t) => now - t < 5 * 60_000
  );
  violationTimestamps.set(uid, recentViolations);
  if (recentViolations.length >= MAX_VIOLATIONS_PER_5MIN) {
    const oldest = recentViolations[0];
    const retryAfterMs = Math.max(1000, VIOLATION_COOLDOWN_MS - (now - oldest));
    if (now - recentViolations[recentViolations.length - 1] < VIOLATION_COOLDOWN_MS) {
      return {
        allowed: false,
        rateLimited: true,
        retryAfterMs,
        severity: 'mild',
        category: 'spam',
        eventCode: 'moderation_cooldown',
        warning:
          "Blip: Let's take a quick breather! You've had a few blocked messages in a row. Please wait a moment before sending again.",
      };
    }
  }

  // Check per-user message rate limits
  const recent = (messageTimestamps.get(uid) ?? []).filter((t) => now - t < 60_000);
  if (recent.length > 0 && now - recent[recent.length - 1] < MIN_COOLDOWN_MS) {
    return {
      allowed: false,
      rateLimited: true,
      retryAfterMs: MIN_COOLDOWN_MS - (now - recent[recent.length - 1]),
      severity: 'none',
      category: 'spam',
      eventCode: 'rate_limit_burst',
      warning: 'Blip: Slow down a little! Please wait a moment between messages.',
    };
  }
  if (recent.length >= MAX_MESSAGES_PER_MIN) {
    return {
      allowed: false,
      rateLimited: true,
      retryAfterMs: Math.max(1000, 60_000 - (now - recent[0])),
      severity: 'none',
      category: 'spam',
      eventCode: 'rate_limit_minute',
      warning: 'Blip: You’re sending messages very quickly. Please wait a few seconds before trying again.',
    };
  }

  const evalResult = evaluateMessageContent(rawText);
  if (!evalResult.allowed) {
    if (evalResult.severity !== 'none') {
      recentViolations.push(now);
      violationTimestamps.set(uid, recentViolations);
    }
    return {
      allowed: false,
      severity: evalResult.severity,
      category: evalResult.category,
      warning: evalResult.warning,
      eventCode: evalResult.category ? `blocked_${evalResult.category}` : 'invalid_message',
    };
  }

  recent.push(now);
  messageTimestamps.set(uid, recent);

  return {
    allowed: true,
    sanitizedText: evalResult.sanitizedText,
    severity: 'none',
  };
}
