const MAX_IMAGE_DATA_URL_LENGTH = 150000;

export function slugifyStudioId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return base || 'studio';
}

export function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function compressImageFile(file: File, maxDimension = 840): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose a valid image file (PNG, JPG, WebP, or GIF).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode that image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process the image in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const qualities = [0.76, 0.62, 0.48, 0.35];
        for (const q of qualities) {
          const dataUrl = canvas.toDataURL('image/jpeg', q);
          if (dataUrl.length <= MAX_IMAGE_DATA_URL_LENGTH) {
            resolve(dataUrl);
            return;
          }
        }

        // Try smaller dimensions once
        const smallCanvas = document.createElement('canvas');
        smallCanvas.width = Math.max(1, Math.round(width * 0.6));
        smallCanvas.height = Math.max(1, Math.round(height * 0.6));
        const sCtx = smallCanvas.getContext('2d');
        if (sCtx) {
          sCtx.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
          const fallback = smallCanvas.toDataURL('image/jpeg', 0.55);
          if (fallback.length <= MAX_IMAGE_DATA_URL_LENGTH) {
            resolve(fallback);
            return;
          }
        }

        reject(
          new Error(
            'Image is still too large after compression. Try a smaller image or paste an https:// image URL.'
          )
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.toLowerCase().includes('quota exceeded');
}

export function getFriendlyError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.toLowerCase().includes('quota exceeded')) {
    return 'Daily database quota reached. It resets at midnight Pacific.';
  }
  if (raw.includes('popup-closed-by-user')) {
    return 'Sign-in window was closed before finishing.';
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'You do not have permission for that action. Make sure you are signed in with a verified account.';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // Plain error string
  }
  return raw || fallback;
}
