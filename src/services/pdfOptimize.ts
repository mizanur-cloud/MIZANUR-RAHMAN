import jsPDF from 'jspdf';

export const SCHOOL_LOGO_PDF_ALIAS = 'school-crest-logo';

/**
 * Creates a space-efficient A4 jsPDF instance with Flate stream compression
 * and minimal font embedding enabled.
 */
export function createCompressedA4Pdf(orientation: 'landscape' | 'portrait'): jsPDF {
  return new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
    putOnlyUsedFonts: true,
  });
}

/**
 * Creates a high-DPI offscreen canvas scaled to target resolution while keeping
 * logical drawing coordinates unchanged via ctx.scale(scale, scale).
 */
export function createScaledPdfCanvas(
  logicalWidth: number,
  logicalHeight: number,
  scale = 0.85
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null; scale: number } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(logicalWidth * scale));
  canvas.height = Math.max(1, Math.round(logicalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Paint pure white base before scaling so JPEG never contains dark/transparent borders
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
  }
  return { canvas, ctx, scale };
}

/**
 * Encodes a rendered sheet canvas as high-quality JPEG (tiny footprint vs PNG)
 * and places it onto the PDF page, then releases canvas memory immediately.
 */
export function addCompressedCanvasPage(
  doc: jsPDF,
  canvas: HTMLCanvasElement,
  pageWidthMm: number,
  pageHeightMm: number,
  jpegQuality = 0.86
): void {
  const imgData = canvas.toDataURL('image/jpeg', jpegQuality);
  doc.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  // Release GPU/RAM backing store immediately after serialization
  canvas.width = 0;
  canvas.height = 0;
}
