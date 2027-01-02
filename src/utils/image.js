/**
 * Resizes and compresses an uploaded logo image file to fit within maxSize x maxSize
 * while preserving aspect ratio and PNG alpha transparency.
 */
export const compressLogoFile = (file, maxSize = 512) =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not acquire 2D canvas context');
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const webpUrl = canvas.toDataURL('image/webp', 0.88);
        const dataUrl = webpUrl.startsWith('data:image/webp')
          ? webpUrl
          : canvas.toDataURL('image/png');
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image file'));
    };

    img.src = objectUrl;
  });

const MAX_SVG_BYTES = 350 * 1024;

/**
 * Strips scripts and inline event handlers from uploaded SVG markup before
 * encoding as a crisp vector `data:image/svg+xml` URL for broadcast overlays.
 */
const sanitizeSvgMarkup = (raw) =>
  raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');

/**
 * Processes an uploaded broadcast title or sponsor graphic:
 * - Preserves `.svg` files as infinite-resolution sanitized vector data URLs.
 * - Compresses `.png`/`.webp`/`.jpg` files cleanly while keeping alpha transparency.
 */
export const processBroadcastGraphicFile = async (file, maxSize = 1024) => {
  if (!file) return null;
  const isSvg =
    file.type === 'image/svg+xml' ||
    (typeof file.name === 'string' && file.name.toLowerCase().endsWith('.svg'));

  if (isSvg) {
    if (file.size > MAX_SVG_BYTES) {
      throw new Error('SVG graphic must be 350 KB or smaller.');
    }
    const rawText = await file.text();
    const cleaned = sanitizeSvgMarkup(rawText).trim();
    if (!cleaned.toLowerCase().includes('<svg')) {
      throw new Error('Invalid SVG file.');
    }
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleaned)}`;
  }

  return compressLogoFile(file, maxSize);
};

