'use client';

import { parseReceiptText } from '@/lib/receiptParser';
import { ParsedReceiptData } from '@/types/receipt';

/**
 * Prepares a clean JPEG base64 data URL (capped at 1800px) for fast, sharp Vision AI reading.
 */
export async function encodeReceiptImageForVision(file: File | Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1800;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Canvas unavailable');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.9);
}

/**
 * Isolates receipt paper against wood/table backgrounds, removes uneven lighting/creases,
 * and returns a clean 2x-scaled PNG data URL for Tesseract OCR fallback.
 */
export async function preprocessReceiptImage(file: File | Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = width;
  srcCanvas.height = height;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) {
    bitmap.close();
    return URL.createObjectURL(file);
  }

  srcCtx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const imgData = srcCtx.getImageData(0, 0, width, height);
  const data = imgData.data;

  const lum = new Uint8Array(width * height);
  const paperMask = new Uint8Array(width * height);
  const rowLeft = new Int32Array(height).fill(-1);
  const rowRight = new Int32Array(height).fill(-1);

  for (let y = 0; y < height; y++) {
    let run = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      lum[y * width + x] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);

      if (b > 75 && r - b < 28) {
        run++;
        if (run >= 14 && rowLeft[y] === -1) rowLeft[y] = x - 13;
      } else {
        run = 0;
      }
    }

    run = 0;
    for (let x = width - 1; x >= 0; x--) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const b = data[i + 2];
      if (b > 75 && r - b < 28) {
        run++;
        if (run >= 14 && rowRight[y] === -1) rowRight[y] = x + 13;
      } else {
        run = 0;
      }
    }

    if (rowLeft[y] !== -1 && rowRight[y] - rowLeft[y] > width * 0.22) {
      const start = Math.max(0, rowLeft[y]);
      const end = Math.min(width - 1, rowRight[y]);
      for (let x = start; x <= end; x++) {
        paperMask[y * width + x] = 1;
      }
    }
  }

  let paperPixels = 0;
  for (let i = 0; i < paperMask.length; i++) paperPixels += paperMask[i];
  if (paperPixels <= width * height * 0.12) {
    paperMask.fill(1);
  }

  const rad = 16;
  const maxH = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const off = y * width;
    for (let x = 0; x < width; x++) {
      if (!paperMask[off + x]) continue;
      let m = 0;
      const x1 = Math.max(0, x - rad);
      const x2 = Math.min(width - 1, x + rad);
      for (let kx = x1; kx <= x2; kx++) {
        if (paperMask[off + kx] && lum[off + kx] > m) m = lum[off + kx];
      }
      maxH[off + x] = m;
    }
  }

  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  const flat = new Uint8Array(width * height);
  flat.fill(255);

  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      const idx = y * width + x;
      if (!paperMask[idx]) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      let m = 0;
      const y1 = Math.max(0, y - rad);
      const y2 = Math.min(height - 1, y + rad);
      for (let ky = y1; ky <= y2; ky++) {
        const v = maxH[ky * width + x];
        if (v > m) m = v;
      }
      if (m < 75) continue;
      const ratio = lum[idx] / m;
      const out = Math.round(((ratio - 0.52) / 0.36) * 255);
      flat[idx] = out < 0 ? 0 : out > 255 ? 255 : out;
    }
  }

  if (maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = width - 1;
    maxY = height - 1;
  }

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const outCanvas = document.createElement('canvas');
  const outScale = cw < 1000 ? 2 : 1;
  outCanvas.width = cw * outScale;
  outCanvas.height = ch * outScale;

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = cw;
  cropCanvas.height = ch;
  const cropCtx = cropCanvas.getContext('2d')!;
  const cropImg = cropCtx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const v = flat[(minY + y) * width + (minX + x)];
      const p = (y * cw + x) * 4;
      cropImg.data[p] = v;
      cropImg.data[p + 1] = v;
      cropImg.data[p + 2] = v;
      cropImg.data[p + 3] = 255;
    }
  }
  cropCtx.putImageData(cropImg, 0, 0);

  const outCtx = outCanvas.getContext('2d')!;
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(cropCanvas, 0, 0, outCanvas.width, outCanvas.height);

  return outCanvas.toDataURL('image/png');
}

export async function runReceiptOcr(
  file: File,
  onProgress?: (progressPct: number, stage: 'preprocess' | 'ocr') => void
): Promise<ParsedReceiptData> {
  onProgress?.(10, 'preprocess');
  const processedDataUrl = await preprocessReceiptImage(file);

  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(Math.min(95, Math.round(20 + m.progress * 75)), 'ocr');
      }
    },
  });

  try {
    await worker.setParameters({
      tessedit_pageseg_mode: '6' as any,
      preserve_interword_spaces: '1',
    });
    const result = await worker.recognize(processedDataUrl);
    onProgress?.(100, 'ocr');
    return parseReceiptText(result.data.text || '');
  } finally {
    await worker.terminate();
  }
}
