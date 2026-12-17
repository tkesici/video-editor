import { ClipTransform, TextStyle } from '../shared/types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawTextClipToContext(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  style: TextStyle,
  transform: ClipTransform,
  extraOpacity = 1
) {
  const text = style.text ?? '';
  if (!text.trim()) return;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, transform.opacity * extraOpacity));

  const cx = canvasWidth / 2 + transform.x;
  const cy = canvasHeight / 2 + transform.y;

  ctx.translate(cx, cy);
  if (transform.rotation) {
    ctx.rotate((transform.rotation * Math.PI) / 180);
  }
  const sx = transform.scale * (transform.flipH ? -1 : 1);
  const sy = transform.scale * (transform.flipV ? -1 : 1);
  ctx.scale(sx, sy);

  const fontStyle = `${style.italic ? 'italic ' : ''}${style.bold ? 'bold ' : ''}${style.fontSize}px "${style.fontFamily}", "Segoe UI", sans-serif`;
  ctx.font = fontStyle;
  ctx.textBaseline = 'middle';
  ctx.textAlign = style.align;

  const lines = text.split('\n');
  const lineHeight = style.fontSize * 1.25;
  const totalHeight = lines.length * lineHeight;
  const maxWidth = lines.reduce((m, line) => Math.max(m, ctx.measureText(line).width), 0);

  const pad = style.boxPadding || 12;
  const boxW = maxWidth + pad * 2;
  const boxH = totalHeight + pad * 1.4;

  let boxX = -boxW / 2;
  if (style.align === 'left') boxX = -pad;
  if (style.align === 'right') boxX = -boxW + pad;
  const boxY = -boxH / 2;

  if (style.backgroundOpacity > 0.01) {
    ctx.save();
    ctx.globalAlpha *= style.backgroundOpacity;
    ctx.fillStyle = style.backgroundColor || '#000000';
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, style.borderRadius || 0);
    ctx.fill();
    ctx.restore();
  }

  if (style.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = Math.max(6, style.fontSize * 0.14);
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 3;
  }

  const startY = -((lines.length - 1) * lineHeight) / 2;
  const textX = style.align === 'center' ? 0 : style.align === 'left' ? 0 : 0;

  lines.forEach((line, idx) => {
    const y = startY + idx * lineHeight;
    if (style.strokeWidth > 0) {
      ctx.lineWidth = style.strokeWidth * 2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = style.strokeColor || '#000000';
      ctx.strokeText(line, textX, y);
    }
    ctx.fillStyle = style.color || '#ffffff';
    ctx.fillText(line, textX, y);
  });

  ctx.restore();
}

export function renderTextOverlayDataUrl(
  width: number,
  height: number,
  style: TextStyle,
  transform: ClipTransform
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawTextClipToContext(ctx, width, height, style, transform, 1);
  }
  return canvas.toDataURL('image/png');
}
