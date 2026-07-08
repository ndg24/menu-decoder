const MAX_DIMENSION = 1600;
const TARGET_BYTES = 1_000_000;
const MIN_QUALITY = 0.4;

export interface CompressedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
}

export async function compressImage(file: File): Promise<CompressedImage> {
  const image = await loadImage(file);
  const { width, height } = fitDimensions(image.naturalWidth, image.naturalHeight, MAX_DIMENSION);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.drawImage(image, 0, 0, width, height);

  let quality = 0.85;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);

  while (estimateBytes(dataUrl) > TARGET_BYTES && quality > MIN_QUALITY) {
    quality -= 0.15;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  return {
    dataUrl,
    base64: dataUrl.split(',')[1],
    mimeType: 'image/jpeg',
  };
}

function estimateBytes(dataUrl: string): number {
  return (dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not load image'));
    };
    img.src = url;
  });
}

function fitDimensions(width: number, height: number, maxDimension: number) {
  if (width <= maxDimension && height <= maxDimension) return { width, height };
  const scale = maxDimension / Math.max(width, height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
