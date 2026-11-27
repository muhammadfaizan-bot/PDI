import { FIELD_LIMITS } from '../types/guide';

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const MAX_RAW_BYTES = 15 * 1024 * 1024; // 15 MB raw input ceiling
const TARGET_MAX_DATA_URL_CHARS = 560000; // ~410 KB binary ceiling, well below Firestore 1MB limit
const MAX_WIDTH = 1120;
const MAX_HEIGHT = 1600;

export interface OptimizedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeKb: number;
  originalSizeKb: number;
  mimeType: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file from your device.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The selected file appears to be corrupted or is not a valid image.'));
    img.src = src;
  });
}

export async function optimizeScreenshotFile(file: File): Promise<OptimizedImageResult> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Unsupported file format. Please upload a PNG, JPG, JPEG, or WEBP screenshot.');
  }

  if (file.size === 0) {
    throw new Error('The selected file is empty.');
  }

  if (file.size > MAX_RAW_BYTES) {
    throw new Error('Image is larger than 15 MB. Please select a smaller screenshot.');
  }

  const originalSizeKb = Math.max(1, Math.round(file.size / 1024));
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (!srcWidth || !srcHeight) {
    throw new Error('Could not determine image dimensions.');
  }

  let scale = 1;
  if (srcWidth > MAX_WIDTH) {
    scale = Math.min(scale, MAX_WIDTH / srcWidth);
  }
  if (srcHeight > MAX_HEIGHT) {
    scale = Math.min(scale, MAX_HEIGHT / srcHeight);
  }

  let targetWidth = Math.max(1, Math.round(srcWidth * scale));
  let targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image optimization.');
  }

  const renderToDataUrl = (w: number, h: number, mime: string, quality: number): string => {
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL(mime, quality);
  };

  // Detect WebP support in canvas.toDataURL
  let preferredMime = 'image/webp';
  const probe = renderToDataUrl(4, 4, 'image/webp', 0.8);
  if (!probe.startsWith('data:image/webp')) {
    preferredMime = 'image/jpeg';
  }

  const qualitySteps = [0.88, 0.8, 0.72, 0.64, 0.56];
  let bestDataUrl = '';

  for (let pass = 0; pass < 3; pass += 1) {
    for (const q of qualitySteps) {
      const candidate = renderToDataUrl(targetWidth, targetHeight, preferredMime, q);
      bestDataUrl = candidate;
      if (candidate.length <= TARGET_MAX_DATA_URL_CHARS) {
        const sizeKb = Math.max(1, Math.round((candidate.length * 0.75) / 1024));
        return {
          dataUrl: candidate,
          width: targetWidth,
          height: targetHeight,
          sizeKb,
          originalSizeKb,
          mimeType: preferredMime,
        };
      }
    }
    // Downscale proportionally if still above target threshold
    targetWidth = Math.max(320, Math.round(targetWidth * 0.8));
    targetHeight = Math.max(320, Math.round(targetHeight * 0.8));
  }

  if (bestDataUrl.length > FIELD_LIMITS.screenshotUrlMax) {
    throw new Error(
      'This screenshot is too detailed to compress safely under the storage limit. Please crop or resize the image and try again.'
    );
  }

  const sizeKb = Math.max(1, Math.round((bestDataUrl.length * 0.75) / 1024));
  return {
    dataUrl: bestDataUrl,
    width: targetWidth,
    height: targetHeight,
    sizeKb,
    originalSizeKb,
    mimeType: preferredMime,
  };
}

/**
 * Generates clean illustrative mobile app UI mockup screenshots via Canvas
 * for the optional 1-click starter template in the Admin Panel.
 */
export function generateStarterScreenMockup(
  stepLabel: string,
  screenTitle: string,
  highlightLabel: string,
  items: string[]
): { dataUrl: string; width: number; height: number; sizeKb: number } {
  const width = 540;
  const height = 840;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', width, height, sizeKb: 0 };
  }

  // Soft neutral canvas backdrop
  ctx.fillStyle = '#F6F5F2';
  ctx.fillRect(0, 0, width, height);

  // Phone bezel
  const px = 48;
  const py = 36;
  const pw = width - 96;
  const ph = height - 72;

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E2DFD9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 32);
  ctx.fill();
  ctx.stroke();

  // Status bar notch
  ctx.fillStyle = '#141413';
  ctx.beginPath();
  ctx.roundRect(width / 2 - 44, py + 14, 88, 18, 9);
  ctx.fill();

  // App header
  ctx.fillStyle = '#141413';
  ctx.font = '600 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('L A A M', width / 2, py + 66);

  ctx.strokeStyle = '#EFECE6';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + 20, py + 84);
  ctx.lineTo(px + pw - 20, py + 84);
  ctx.stroke();

  // Step indicator label inside app mockup
  ctx.textAlign = 'left';
  ctx.fillStyle = '#78716C';
  ctx.font = '500 12px monospace';
  ctx.fillText(stepLabel.toUpperCase(), px + 28, py + 116);

  // Screen title
  ctx.fillStyle = '#141413';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(screenTitle, px + 28, py + 148);

  // UI list rows
  let rowY = py + 184;
  items.forEach((item, idx) => {
    const isHighlighted = idx === 1;
    ctx.fillStyle = isHighlighted ? '#141413' : '#FAF9F7';
    ctx.strokeStyle = isHighlighted ? '#141413' : '#E7E5E0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(px + 24, rowY, pw - 48, 72, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isHighlighted ? '#FFFFFF' : '#141413';
    ctx.font = '600 15px sans-serif';
    ctx.fillText(item, px + 42, rowY + 34);

    ctx.fillStyle = isHighlighted ? '#D6D3CD' : '#78716C';
    ctx.font = '400 12px sans-serif';
    ctx.fillText(isHighlighted ? highlightLabel : 'LAAM Mobile App', px + 42, rowY + 54);

    rowY += 90;
  });

  // Bottom CTA bar inside mockup
  ctx.fillStyle = '#141413';
  ctx.beginPath();
  ctx.roundRect(px + 24, py + ph - 82, pw - 48, 48, 12);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(highlightLabel, width / 2, py + ph - 53);

  const dataUrl = canvas.toDataURL('image/webp', 0.85);
  const finalUrl = dataUrl.startsWith('data:image/webp')
    ? dataUrl
    : canvas.toDataURL('image/jpeg', 0.85);
  const sizeKb = Math.max(1, Math.round((finalUrl.length * 0.75) / 1024));
  return { dataUrl: finalUrl, width, height, sizeKb };
}
