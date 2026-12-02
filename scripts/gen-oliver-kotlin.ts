// Gera android/app/src/main/java/com/fintrack/casal/ui/oliver/OliverArt.kt a partir de shared/oliverArt.ts.
// Uso: node scripts/gen-oliver-kotlin.ts
import { writeFileSync } from 'node:fs';
import { HEAD_ANCHOR, MOOD_EXTRA, OUTFIT_SHAPES, STICKER_FOR_MOOD, type Shape } from '../shared/oliverArt.ts';

const OUT = new URL('../android/app/src/main/java/com/fintrack/casal/ui/oliver/OliverArt.kt', import.meta.url);
const f = (n: number | undefined) => (n === undefined ? 'null' : `${Number(n)}f`);
const c = (hex: string | undefined) => (hex && hex !== 'none' ? `0xFF${hex.replace('#', '').toUpperCase().padEnd(6, '0')}` : 'null');
const s = (t: string) => JSON.stringify(t);

function shape(x: Shape): string {
  switch (x.kind) {
    case 'path':
      return `ArtShape.PathShape(${s(x.d)}, ${c(x.fill)}, ${c(x.stroke)}, ${f(x.strokeWidth)}, ${f(x.opacity)})`;
    case 'circle':
      return `ArtShape.CircleShape(${f(x.cx)}, ${f(x.cy)}, ${f(x.r)}, ${c(x.fill)}, ${c(x.stroke)}, ${f(x.strokeWidth)})`;
    case 'ellipse':
      return `ArtShape.EllipseShape(${f(x.cx)}, ${f(x.cy)}, ${f(x.rx)}, ${f(x.ry)}, ${c(x.fill)}, ${c(x.stroke)}, ${f(x.strokeWidth)}, ${f(x.rotate ?? 0)})`;
    case 'rect':
      return `ArtShape.RectShape(${f(x.x)}, ${f(x.y)}, ${f(x.width)}, ${f(x.height)}, ${f(x.rx)}, ${c(x.fill)}, ${c(x.stroke)}, ${f(x.strokeWidth)})`;
    case 'text':
      return `ArtShape.TextShape(${f(x.x)}, ${f(x.y)}, ${s(x.text)}, ${c(x.fill)}, ${f(x.fontSize)}, ${x.fontWeight === '700' || x.fontWeight === 'bold'})`;
  }
}
const list = (shapes: Shape[]) => `listOf(\n${shapes.map((x) => `            ${shape(x)},`).join('\n')}\n        )`;

const kt = `// ARQUIVO GERADO por scripts/gen-oliver-kotlin.ts a partir de shared/oliverArt.ts — não edite à mão.
package com.fintrack.casal.ui.oliver

object OliverArt {
    /** Emoção → adesivo (drawable oliver_<id>). */
    val stickerForMood: Map<String, String> = mapOf(
${Object.entries(STICKER_FOR_MOOD).map(([k, v]) => `        ${s(k)} to ${s(v)},`).join('\n')}
    )

    /** Onde fica o topo da cabeça em cada adesivo (coordenadas do adesivo 512×512). */
    val headAnchor: Map<String, HeadAnchor> = mapOf(
${Object.entries(HEAD_ANCHOR).map(([k, a]) => `        ${s(k)} to HeadAnchor(${f(a.cx)}, ${f(a.top)}, ${f(a.width)}, ${f(a.tilt)}),`).join('\n')}
    )

    /** Acessórios de cada época, desenhados numa caixa de 100 de largura centrada no topo da cabeça. */
    val outfitShapes: Map<String, List<ArtShape>> = mapOf(
${Object.entries(OUTFIT_SHAPES).map(([k, v]) => `        ${s(k)} to ${list(v)},`).join('\n')}
    )

    /** Elementos extras por humor (ex.: o "?" do curioso), em coordenadas do adesivo. */
    val moodExtra: Map<String, List<ArtShape>> = mapOf(
${Object.entries(MOOD_EXTRA).map(([k, v]) => `        ${s(k)} to ${list(v as Shape[])},`).join('\n')}
    )
}
`;
writeFileSync(OUT, kt);
console.log('OliverArt.kt gerado');
