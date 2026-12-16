export const SCHOOL_LOGO_URL = '/assets/aistudio/logo_ad9fde5b.jpg';

let cachedBytesPromise: Promise<Uint8Array | null> | null = null;
let cachedDataUrlPromise: Promise<string | null> | null = null;
let cachedImagePromise: Promise<HTMLImageElement | null> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function loadSchoolLogoBytes(): Promise<Uint8Array | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  if (!cachedBytesPromise) {
    cachedBytesPromise = fetch(SCHOOL_LOGO_URL)
      .then(async res => {
        if (!res.ok) return null;
        const buf = await res.arrayBuffer();
        return new Uint8Array(buf);
      })
      .catch(() => null);
  }
  return cachedBytesPromise;
}

export async function loadSchoolLogoDataUrl(): Promise<string | null> {
  if (typeof window === 'undefined' || typeof btoa === 'undefined') return null;
  if (!cachedDataUrlPromise) {
    cachedDataUrlPromise = loadSchoolLogoImage()
      .then(async img => {
        if (img && typeof document !== 'undefined') {
          try {
            const maxDim = 240;
            const natW = img.naturalWidth || maxDim;
            const natH = img.naturalHeight || maxDim;
            const ratio = Math.min(1, maxDim / Math.max(natW, natH));
            const w = Math.max(1, Math.round(natW * ratio));
            const h = Math.max(1, Math.round(natH * ratio));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, w, h);
              ctx.drawImage(img, 0, 0, w, h);
              const compressed = canvas.toDataURL('image/jpeg', 0.86);
              canvas.width = 0;
              canvas.height = 0;
              return compressed;
            }
          } catch {
            // Fall through to raw bytes fallback
          }
        }
        const bytes = await loadSchoolLogoBytes();
        if (!bytes) return null;
        return `data:image/jpeg;base64,${arrayBufferToBase64(bytes.buffer as ArrayBuffer)}`;
      })
      .catch(() => null);
  }
  return cachedDataUrlPromise;
}

export async function loadSchoolLogoImage(): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (!cachedImagePromise) {
    cachedImagePromise = new Promise<HTMLImageElement | null>(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = SCHOOL_LOGO_URL;
    });
  }
  return cachedImagePromise;
}
