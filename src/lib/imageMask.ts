/**
 * Préparation d'une photo de devoir avant tout envoi : cadrage, puis masquage au pinceau en aplat opaque
 * (jamais de flou : un flou peut être inversé). Logique pure ; le dessin se fait sur un Canvas.
 * Seule l'image retraitée est exportée ; l'originale n'est jamais transmise.
 */
export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Stroke {
  /** Coordonnées dans l'image recadrée. */
  points: Point[];
  size: number;
}

export const MASK_COLOR = '#000000';
export const MIN_CROP = 20;

/** Rectangle entre deux points (dans n'importe quel sens), limité à l'image. */
export function cropRect(a: Point, b: Point, width: number, height: number): Rect {
  const x1 = Math.min(Math.max(Math.min(a.x, b.x), 0), width);
  const y1 = Math.min(Math.max(Math.min(a.y, b.y), 0), height);
  const x2 = Math.min(Math.max(Math.max(a.x, b.x), 0), width);
  const y2 = Math.min(Math.max(Math.max(a.y, b.y), 0), height);
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export const validCrop = (r: Rect | null): r is Rect => !!r && r.w >= MIN_CROP && r.h >= MIN_CROP;

/** Passe d'un point de l'écran (élément affiché à `shown`) à un point de l'image (taille `real`). */
export function toImage(p: Point, shown: { w: number; h: number }, real: { w: number; h: number }): Point {
  return { x: (p.x / shown.w) * real.w, y: (p.y / shown.h) * real.h };
}

export interface Mask {
  strokes: Stroke[];
  /** Le parent a vérifié que tout ce qui est sensible est couvert : étape obligatoire avant l'export. */
  confirmed: boolean;
}

export const emptyMask = (): Mask => ({ strokes: [], confirmed: false });

/** Tout changement de masque annule la confirmation : il faut revérifier. */
export const addStroke = (m: Mask, s: Stroke): Mask => ({ strokes: [...m.strokes, s], confirmed: false });
export const undo = (m: Mask): Mask => ({ strokes: m.strokes.slice(0, -1), confirmed: false });
export const confirmMask = (m: Mask, confirmed: boolean): Mask => ({ ...m, confirmed });
export const canExport = (m: Mask) => m.confirmed;

/** Contexte 2D minimal, pour pouvoir tester le rendu sans navigateur. */
export interface Ctx {
  drawImage(image: never, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, a: number, b: number): void;
  fill(): void;
  stroke(): void;
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  globalAlpha: number;
  filter: string;
}

/** Dessine la zone recadrée puis les traits en aplat opaque. */
export function render(ctx: Ctx, image: unknown, crop: Rect, mask: Mask) {
  ctx.globalAlpha = 1;
  ctx.filter = 'none';
  ctx.drawImage(image as never, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
  ctx.fillStyle = MASK_COLOR;
  ctx.strokeStyle = MASK_COLOR;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of mask.strokes) {
    ctx.lineWidth = s.size;
    ctx.beginPath();
    if (s.points.length === 1) {
      ctx.arc(s.points[0].x, s.points[0].y, s.size / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.moveTo(s.points[0].x, s.points[0].y);
    for (const p of s.points.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}
