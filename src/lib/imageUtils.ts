export interface CropInsets {
  top: number; // percentage 0..40
  right: number;
  bottom: number;
  left: number;
}

export async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load the selected image.'));
    img.src = src;
  });
}

/**
 * Applies rotation (0, 90, 180, 270) and crop insets, resizing down to maxDim
 * for fast Gemini upload and producing both full analysis JPEG and compact thumbnail JPEG (<90KB).
 */
export async function processStudyImage(
  sourceDataUrl: string,
  rotationDeg: number,
  crop: CropInsets,
  maxDim = 1600
): Promise<{
  analysisDataUrl: string;
  analysisBase64: string;
  thumbnailDataUrl: string;
  mimeType: 'image/jpeg';
}> {
  const img = await loadImageElement(sourceDataUrl);
  const normRot = ((rotationDeg % 360) + 360) % 360;
  const swapAxes = normRot === 90 || normRot === 270;

  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = swapAxes ? img.naturalHeight : img.naturalWidth;
  rotCanvas.height = swapAxes ? img.naturalWidth : img.naturalHeight;

  const rotCtx = rotCanvas.getContext('2d');
  if (!rotCtx) {
    throw new Error('Canvas image processing is unavailable in this browser.');
  }

  rotCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
  rotCtx.rotate((normRot * Math.PI) / 180);
  rotCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

  // Compute crop rectangle on rotated canvas
  const sx = Math.round((crop.left / 100) * rotCanvas.width);
  const sy = Math.round((crop.top / 100) * rotCanvas.height);
  const sw = Math.max(32, Math.round(((100 - crop.left - crop.right) / 100) * rotCanvas.width));
  const sh = Math.max(32, Math.round(((100 - crop.top - crop.bottom) / 100) * rotCanvas.height));

  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const outW = Math.max(1, Math.round(sw * scale));
  const outH = Math.max(1, Math.round(sh * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Canvas image processing failed.');
  }
  outCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

  const analysisDataUrl = outCanvas.toDataURL('image/jpeg', 0.88);
  const analysisBase64 = analysisDataUrl.split(',')[1] || '';

  // Compact thumbnail (< 90KB for Firestore safety)
  const thumbMax = 360;
  const thumbScale = Math.min(1, thumbMax / Math.max(sw, sh));
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = Math.max(1, Math.round(sw * thumbScale));
  thumbCanvas.height = Math.max(1, Math.round(sh * thumbScale));
  const thumbCtx = thumbCanvas.getContext('2d');
  let thumbnailDataUrl = '';
  if (thumbCtx) {
    thumbCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, thumbCanvas.width, thumbCanvas.height);
    thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.65);
    if (thumbnailDataUrl.length > 100000) {
      thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.45);
    }
    if (thumbnailDataUrl.length > 110000) {
      thumbnailDataUrl = '';
    }
  }

  return {
    analysisDataUrl,
    analysisBase64,
    thumbnailDataUrl,
    mimeType: 'image/jpeg',
  };
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read the selected image file.'));
    reader.readAsDataURL(file);
  });
}
