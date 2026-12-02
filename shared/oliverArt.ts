import type { OliverMood, OliverOutfit } from './types.ts';

/**
 * Arte do Oliver independente de plataforma: qual adesivo usar para cada humor
 * e os acessórios sazonais desenhados como formas vetoriais (SVG), posicionados
 * sobre a cabeça de cada adesivo. Web (react-dom) e Android (react-native-svg)
 * renderizam as mesmas formas — assim a expressão do humor e a fantasia da
 * época se somam.
 */

export type StickerId = 'joy' | 'calm' | 'sad' | 'angry' | 'celebrate';

export const STICKER_FOR_MOOD: Record<OliverMood, StickerId> = {
  joy: 'joy',
  calm_proud: 'calm',
  curious: 'calm',
  sad: 'sad',
  angry: 'angry',
  celebrate: 'celebrate',
};

/** Âncora da cabeça em cada adesivo (canvas 512×512): centro, topo da cabeça, largura e inclinação. */
export const HEAD_ANCHOR: Record<StickerId, { cx: number; top: number; width: number; tilt: number }> = {
  joy: { cx: 252, top: 84, width: 270, tilt: -6 },
  calm: { cx: 228, top: 56, width: 280, tilt: 0 },
  sad: { cx: 232, top: 52, width: 250, tilt: 0 },
  angry: { cx: 238, top: 60, width: 262, tilt: 0 },
  celebrate: { cx: 258, top: 80, width: 236, tilt: 4 },
};

export type Shape =
  | { kind: 'path'; d: string; fill: string; stroke?: string; strokeWidth?: number; opacity?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; fill: string; stroke?: string; strokeWidth?: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: string; stroke?: string; strokeWidth?: number; rotate?: number }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx: number; fill: string; stroke?: string; strokeWidth?: number }
  | { kind: 'text'; x: number; y: number; text: string; fill: string; fontSize: number; fontWeight?: string };

const INK = '#7A4A3A'; // contorno marrom, como nos adesivos
const W = 3.2;

const heart = (x: number, y: number, s: number, fill: string): Shape => ({
  kind: 'path',
  d: `M ${x} ${y + s * 0.9} C ${x - s * 1.4} ${y - s * 0.1}, ${x - s * 0.7} ${y - s * 1.1}, ${x} ${y - s * 0.35} C ${x + s * 0.7} ${y - s * 1.1}, ${x + s * 1.4} ${y - s * 0.1}, ${x} ${y + s * 0.9} Z`,
  fill,
  stroke: INK,
  strokeWidth: 2,
});

/**
 * Acessórios em coordenadas locais: (0,0) é o topo/centro da cabeça e 100
 * unidades equivalem à largura da cabeça. Y negativo fica acima da cabeça.
 */
export const OUTFIT_SHAPES: Record<Exclude<OliverOutfit, 'none'>, Shape[]> = {
  christmas: [
    { kind: 'path', d: 'M -40 10 C -34 -30, -8 -58, 22 -60 C 38 -60, 46 -50, 50 -38 L 40 -34 C 32 -44, 22 -44, 14 -36 C 30 -18, 38 0, 40 10 Z', fill: '#F4978E', stroke: INK, strokeWidth: W },
    { kind: 'rect', x: -46, y: 0, width: 92, height: 18, rx: 9, fill: '#FFFFFF', stroke: INK, strokeWidth: W },
    { kind: 'circle', cx: 49, cy: -38, r: 11, fill: '#FFFFFF', stroke: INK, strokeWidth: W },
  ],
  newyear: [
    { kind: 'path', d: 'M -20 8 L 4 -62 L 24 8 Z', fill: '#C8F0DC', stroke: INK, strokeWidth: W },
    { kind: 'path', d: 'M -13 -12 L 18 -12 L 21 -2 L -16 -2 Z', fill: '#F9C6D3', opacity: 0.95 },
    { kind: 'path', d: 'M -6 -34 L 11 -34 L 13 -26 L -8 -26 Z', fill: '#FBE7A1', opacity: 0.95 },
    { kind: 'circle', cx: 4, cy: -64, r: 8, fill: '#9ADBC0', stroke: INK, strokeWidth: 2.4 },
    { kind: 'circle', cx: -40, cy: -40, r: 3, fill: '#F9C6D3' },
    { kind: 'circle', cx: 46, cy: -28, r: 3, fill: '#FBE7A1' },
    { kind: 'circle', cx: 38, cy: -58, r: 2.5, fill: '#C3B5F5' },
  ],
  carnival: [
    { kind: 'ellipse', cx: 30, cy: -26, rx: 6, ry: 18, fill: '#C3B5F5', stroke: INK, strokeWidth: 2, rotate: 25 },
    { kind: 'ellipse', cx: 40, cy: -22, rx: 6, ry: 18, fill: '#9ADBC0', stroke: INK, strokeWidth: 2, rotate: 45 },
    { kind: 'ellipse', cx: 20, cy: -28, rx: 5, ry: 15, fill: '#F9C6D3', stroke: INK, strokeWidth: 2, rotate: 5 },
    { kind: 'path', d: 'M 4 2 C 10 -12, 26 -12, 32 -4 C 38 -12, 54 -12, 60 2 C 54 14, 40 14, 32 6 C 24 14, 10 14, 4 2 Z', fill: '#BDEBD5', stroke: INK, strokeWidth: W },
    { kind: 'ellipse', cx: 19, cy: 1, rx: 6, ry: 4, fill: '#F9C6D3' },
    { kind: 'ellipse', cx: 45, cy: 1, rx: 6, ry: 4, fill: '#F9C6D3' },
    { kind: 'circle', cx: -42, cy: -30, r: 4, fill: '#FBE7A1' },
    { kind: 'circle', cx: -30, cy: -52, r: 3, fill: '#9ADBC0' },
    { kind: 'circle', cx: 70, cy: -40, r: 3.5, fill: '#F9C6D3' },
  ],
  easter: [
    { kind: 'ellipse', cx: -22, cy: -40, rx: 12, ry: 36, fill: '#FFFFFF', stroke: INK, strokeWidth: W, rotate: -12 },
    { kind: 'ellipse', cx: -22, cy: -38, rx: 6, ry: 26, fill: '#F9C6D3', rotate: -12 },
    { kind: 'ellipse', cx: 22, cy: -40, rx: 12, ry: 36, fill: '#FFFFFF', stroke: INK, strokeWidth: W, rotate: 12 },
    { kind: 'ellipse', cx: 22, cy: -38, rx: 6, ry: 26, fill: '#F9C6D3', rotate: 12 },
    { kind: 'path', d: 'M -44 8 C -30 -8, 30 -8, 44 8', fill: 'none', stroke: '#F9C6D3', strokeWidth: 7 },
  ],
  valentines: [
    heart(-58, -12, 9, '#F7A8B8'),
    heart(62, -30, 11, '#F7A8B8'),
    heart(52, 36, 7, '#F9C6D3'),
    { kind: 'path', d: 'M 18 2 L 30 -10 L 32 6 Z', fill: '#F7A8B8', stroke: INK, strokeWidth: 2.4 },
    { kind: 'path', d: 'M 46 2 L 34 -10 L 32 6 Z', fill: '#F7A8B8', stroke: INK, strokeWidth: 2.4 },
    { kind: 'circle', cx: 32, cy: -2, r: 4.5, fill: '#F28B9B', stroke: INK, strokeWidth: 2 },
  ],
  anniversary: [
    heart(-60, -20, 10, '#F7A8B8'),
    heart(64, -36, 12, '#F28B9B'),
    heart(-48, 30, 7, '#F9C6D3'),
    heart(58, 34, 8, '#F9C6D3'),
    { kind: 'path', d: 'M 16 2 L 30 -12 L 32 6 Z', fill: '#FBE7A1', stroke: INK, strokeWidth: 2.4 },
    { kind: 'path', d: 'M 48 2 L 34 -12 L 32 6 Z', fill: '#FBE7A1', stroke: INK, strokeWidth: 2.4 },
    { kind: 'circle', cx: 32, cy: -2, r: 5, fill: '#F7A8B8', stroke: INK, strokeWidth: 2 },
    { kind: 'circle', cx: -20, cy: -48, r: 3, fill: '#FBE7A1' },
    { kind: 'circle', cx: 20, cy: -56, r: 2.5, fill: '#C3B5F5' },
  ],
  saojoao: [
    { kind: 'path', d: 'M -28 4 C -30 -30, 30 -30, 28 4 Z', fill: '#E9C98B', stroke: INK, strokeWidth: W },
    { kind: 'rect', x: -29, y: -8, width: 58, height: 8, rx: 3, fill: '#F4978E', stroke: INK, strokeWidth: 2 },
    { kind: 'ellipse', cx: 0, cy: 6, rx: 56, ry: 12, fill: '#F1D7A0', stroke: INK, strokeWidth: W },
    { kind: 'path', d: 'M -20 -18 L -12 -10 M -2 -24 L 6 -16 M 14 -20 L 20 -12', fill: 'none', stroke: '#C9A66B', strokeWidth: 2 },
  ],
  halloween: [
    { kind: 'path', d: 'M -26 4 C -18 -30, -4 -62, 20 -74 C 18 -60, 22 -44, 28 -34 C 30 -20, 28 -6, 26 4 Z', fill: '#C3B5F5', stroke: INK, strokeWidth: W },
    { kind: 'rect', x: -27, y: -10, width: 54, height: 10, rx: 3, fill: '#FBE7A1', stroke: INK, strokeWidth: 2 },
    { kind: 'ellipse', cx: 0, cy: 6, rx: 54, ry: 11, fill: '#B5A3EF', stroke: INK, strokeWidth: W },
    { kind: 'circle', cx: 58, cy: -40, r: 3, fill: '#FBE7A1' },
    { kind: 'circle', cx: -56, cy: -24, r: 2.5, fill: '#F9C6D3' },
  ],
};

/** Detalhe extra por humor (o "?" do curioso). */
export const MOOD_EXTRA: Partial<Record<OliverMood, Shape[]>> = {
  curious: [
    { kind: 'circle', cx: 438, cy: 104, r: 34, fill: '#FFFFFF', stroke: INK, strokeWidth: 3 },
    { kind: 'text', x: 438, y: 118, text: '?', fill: '#7A4A3A', fontSize: 44, fontWeight: '700' },
  ],
};

/** Transformação (SVG) que posiciona o acessório sobre a cabeça do adesivo. */
export function outfitTransform(sticker: StickerId): string {
  const a = HEAD_ANCHOR[sticker];
  return `translate(${a.cx} ${a.top}) rotate(${a.tilt}) scale(${a.width / 100})`;
}
