export interface ProcessedImageResult {
  blob: Blob;
  width: number;
  height: number;
  mimeType: string;
  extension: string;
}

function loadImageFromFile(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Görsel okunamadı.'));
    };
    img.src = url;
  });
}

export async function processImageFile(
  file: File,
  optimize: boolean,
  maxDimension = 1920,
  quality = 0.85,
): Promise<ProcessedImageResult> {
  const img = await loadImageFromFile(file);
  const origWidth = img.naturalWidth || 1200;
  const origHeight = img.naturalHeight || 900;

  if (!optimize) {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    return {
      blob: file,
      width: origWidth,
      height: origHeight,
      mimeType: file.type || 'image/jpeg',
      extension: ext,
    };
  }

  let width = origWidth;
  let height = origHeight;
  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      blob: file,
      width: origWidth,
      height: origHeight,
      mimeType: file.type || 'image/jpeg',
      extension: 'jpg',
    };
  }

  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob(
      (b) => resolve(b || file),
      'image/jpeg',
      quality,
    );
  });

  return {
    blob,
    width,
    height,
    mimeType: 'image/jpeg',
    extension: 'jpg',
  };
}
