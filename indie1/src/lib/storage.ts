import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { storage } from './firebase';
import { makeDocId } from './imageUtils';

export const MAX_BUILD_SIZE_BYTES = 250 * 1024 * 1024; // 250 MB
export const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB

export const ALLOWED_BUILD_EXTENSIONS = [
  '.zip',
  '.rar',
  '.7z',
  '.tar',
  '.gz',
  '.apk',
  '.aab',
  '.exe',
  '.msi',
  '.dmg',
  '.pkg',
  '.appimage',
  '.deb',
  '.rpm',
  '.ipa',
  '.html',
];

export const BUILD_ACCEPT_ATTR = ALLOWED_BUILD_EXTENSIONS.join(',');

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function sanitizeFileName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
  return cleaned || 'build.zip';
}

export function getFileExtension(name: string): string {
  const lower = name.toLowerCase();
  const dot = lower.lastIndexOf('.');
  return dot >= 0 ? lower.slice(dot) : '';
}

export function isIndieHostedUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  return (
    trimmed.includes('firebasestorage.googleapis.com') &&
    trimmed.includes('gen-lang-client-0661648945')
  );
}

function mapStorageError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';

  switch (code) {
    case 'storage/unauthorized':
      return 'Firebase Storage blocked the upload. Enable Storage and publish the rules from storage.rules in Firebase Console → Storage.';
    case 'storage/canceled':
      return 'Upload cancelled.';
    case 'storage/quota-exceeded':
      return 'Firebase Storage quota reached. Check your Firebase Storage plan or delete unused builds.';
    case 'storage/bucket-not-found':
    case 'storage/project-not-found':
      return 'Firebase Storage is not enabled yet. Open Firebase Console → Build → Storage → Get started.';
    case 'storage/retry-limit-exceeded':
      return 'Upload timed out. Check your connection and try again.';
    default:
      if (err instanceof Error && err.message) {
        if (err.message.toLowerCase().includes('cors')) {
          return 'Upload blocked by browser/storage configuration. Make sure Firebase Storage is enabled in Firebase Console.';
        }
        return err.message;
      }
      return 'Could not upload file to Indie storage. Please try again.';
  }
}

export interface UploadProgressInfo {
  percent: number;
  bytesTransferred: number;
  totalBytes: number;
}

export interface UploadResult {
  downloadUrl: string;
  storagePath: string;
  fileName: string;
  fileSize: number;
}

export interface ActiveUploadHandle {
  promise: Promise<UploadResult>;
  cancel: () => void;
}

function startResumableUpload(
  storagePath: string,
  file: File,
  onProgress?: (info: UploadProgressInfo) => void
): ActiveUploadHandle {
  const storageRef = ref(storage, storagePath);
  const task: UploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type || 'application/octet-stream',
    contentDisposition: `attachment; filename="${sanitizeFileName(file.name)}"`,
  });

  const promise = new Promise<UploadResult>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        const total = snapshot.totalBytes || file.size || 1;
        const percent = Math.min(100, Math.round((snapshot.bytesTransferred / total) * 100));
        onProgress?.({
          percent,
          bytesTransferred: snapshot.bytesTransferred,
          totalBytes: total,
        });
      },
      (error) => {
        reject(new Error(mapStorageError(error)));
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve({
            downloadUrl,
            storagePath,
            fileName: sanitizeFileName(file.name),
            fileSize: file.size,
          });
        } catch (err) {
          reject(new Error(mapStorageError(err)));
        }
      }
    );
  });

  return {
    promise,
    cancel: () => {
      task.cancel();
    },
  };
}

export function uploadGameBuild(
  ownerUid: string,
  file: File,
  onProgress?: (info: UploadProgressInfo) => void
): ActiveUploadHandle {
  const ext = getFileExtension(file.name);
  if (!ALLOWED_BUILD_EXTENSIONS.includes(ext)) {
    return {
      promise: Promise.reject(
        new Error(
          `Unsupported file type (${ext || 'unknown'}). Upload a game/app package such as .zip, .apk, .aab, .exe, .dmg, .msi, .7z, .tar, .gz, .AppImage, or .html.`
        )
      ),
      cancel: () => {},
    };
  }
  if (file.size > MAX_BUILD_SIZE_BYTES) {
    return {
      promise: Promise.reject(
        new Error(
          `File is ${formatFileSize(file.size)}. Maximum direct upload size is ${formatFileSize(MAX_BUILD_SIZE_BYTES)}.`
        )
      ),
      cancel: () => {},
    };
  }

  const safeName = sanitizeFileName(file.name);
  const buildId = makeDocId('build');
  const storagePath = `game-builds/${ownerUid}/${buildId}_${safeName}`;
  return startResumableUpload(storagePath, file, onProgress);
}

export function uploadGameplayVideo(
  ownerUid: string,
  file: File,
  onProgress?: (info: UploadProgressInfo) => void
): ActiveUploadHandle {
  const isVideoMime = file.type.startsWith('video/');
  const ext = getFileExtension(file.name);
  const isVideoExt = ['.mp4', '.webm', '.mov', '.ogg', '.m4v'].includes(ext);
  if (!isVideoMime && !isVideoExt) {
    return {
      promise: Promise.reject(
        new Error('Choose a valid video file (.mp4, .webm, .mov, or .ogg).')
      ),
      cancel: () => {},
    };
  }
  if (file.size > MAX_VIDEO_SIZE_BYTES) {
    return {
      promise: Promise.reject(
        new Error(
          `Video is ${formatFileSize(file.size)}. Maximum direct upload size is ${formatFileSize(MAX_VIDEO_SIZE_BYTES)}.`
        )
      ),
      cancel: () => {},
    };
  }

  const safeName = sanitizeFileName(file.name);
  const clipId = makeDocId('vid');
  const storagePath = `game-clips/${ownerUid}/${clipId}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  const task: UploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type || 'video/mp4',
  });

  const promise = new Promise<UploadResult>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        const total = snapshot.totalBytes || file.size || 1;
        onProgress?.({
          percent: Math.min(100, Math.round((snapshot.bytesTransferred / total) * 100)),
          bytesTransferred: snapshot.bytesTransferred,
          totalBytes: total,
        });
      },
      (error) => reject(new Error(mapStorageError(error))),
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve({
            downloadUrl,
            storagePath,
            fileName: safeName,
            fileSize: file.size,
          });
        } catch (err) {
          reject(new Error(mapStorageError(err)));
        }
      }
    );
  });

  return {
    promise,
    cancel: () => task.cancel(),
  };
}

export async function deleteStoredFileByUrl(url: string): Promise<void> {
  if (!isIndieHostedUrl(url)) return;
  try {
    const fileRef = ref(storage, url);
    await deleteObject(fileRef);
  } catch {
    // Best-effort cleanup; ignore if file was already removed or rules deny deletion
  }
}
