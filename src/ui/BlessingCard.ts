import { mulberry32 } from '../core/math';

export const BLESSING_LINES = [
  '愿星光照亮你的每一个冬日。',
  '愿所有温柔与美好，都如期而至。',
  '愿这个圣诞，平安、喜乐，心有所愿。',
] as const;

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export const CARD_FONT_STACK =
  '"Starlight Serif", "Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "WenQuanYi Micro Hei", "Droid Sans Fallback", serif';

function traceRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function fillTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  tracking: number,
): void {
  const chars = [...text];
  const widths = chars.map((char) => ctx.measureText(char).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + tracking * Math.max(0, chars.length - 1);
  let cursor = centerX - total / 2;
  const previous = ctx.textAlign;
  ctx.textAlign = 'left';
  chars.forEach((char, index) => {
    ctx.fillText(char, cursor, y);
    cursor += widths[index] + tracking;
  });
  ctx.textAlign = previous;
}

function drawTreeMark(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  ctx.fillStyle = '#14663c';
  ctx.strokeStyle = '#e7c98a';
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.lineTo(42, -18);
  ctx.lineTo(24, -18);
  ctx.lineTo(68, 42);
  ctx.lineTo(18, 42);
  ctx.lineTo(18, 74);
  ctx.lineTo(-18, 74);
  ctx.lineTo(-18, 42);
  ctx.lineTo(-68, 42);
  ctx.lineTo(-24, -18);
  ctx.lineTo(-42, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f0d48a';
  ctx.beginPath();
  ctx.moveTo(0, -98);
  ctx.lineTo(8, -78);
  ctx.lineTo(0, -84);
  ctx.lineTo(-8, -78);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export async function ensureCardFont(): Promise<void> {
  if (!document.fonts?.load) return;
  try {
    await document.fonts.load(`500 72px "Starlight Serif"`);
    await document.fonts.load(`500 46px "Starlight Serif"`);
  } catch {
    // System fonts in the stack still cover the Chinese glyphs.
  }
}

export function drawBlessingCard(ctx: CanvasRenderingContext2D): void {
  const width = CARD_WIDTH;
  const height = CARD_HEIGHT;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#1a2744');
  gradient.addColorStop(0.48, '#10192e');
  gradient.addColorStop(1, '#070b14');
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const rand = mulberry32(12);
  for (let index = 0; index < 96; index += 1) {
    ctx.globalAlpha = 0.25 + rand() * 0.7;
    ctx.fillStyle = rand() > 0.86 ? '#f0d7a4' : '#e7eefc';
    ctx.beginPath();
    ctx.arc(rand() * width, rand() * height * 0.82, rand() * 1.7 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = '#e7c98a';
  ctx.lineWidth = 3;
  traceRoundRect(ctx, 48, 48, width - 96, height - 96, 28);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(231, 201, 138, 0.45)';
  ctx.lineWidth = 1.5;
  traceRoundRect(ctx, 68, 68, width - 136, height - 136, 20);
  ctx.stroke();

  drawTreeMark(ctx, width / 2, 300);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3e2b6';
  ctx.font = `500 54px ${CARD_FONT_STACK}`;
  fillTracked(ctx, 'MERRY CHRISTMAS', width / 2, 500, 8);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#e7c98a';
  ctx.font = `500 28px ${CARD_FONT_STACK}`;
  ctx.fillText('✦', width / 2, 570);

  ctx.fillStyle = '#f7f1e6';
  ctx.font = `500 46px ${CARD_FONT_STACK}`;
  BLESSING_LINES.forEach((line, index) => {
    ctx.fillText(line, width / 2, 690 + index * 100);
  });

  ctx.fillStyle = 'rgba(243, 226, 182, 0.82)';
  ctx.font = `500 26px ${CARD_FONT_STACK}`;
  fillTracked(ctx, 'STARLIGHT', width / 2, 1120, 16);
}

export class BlessingCard {
  private readonly canvas = document.createElement('canvas');

  constructor() {
    this.canvas.width = CARD_WIDTH;
    this.canvas.height = CARD_HEIGHT;
  }

  async rasterize(): Promise<HTMLCanvasElement> {
    await ensureCardFont();
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建祝福卡片画布');
    drawBlessingCard(ctx);
    return this.canvas;
  }
}
