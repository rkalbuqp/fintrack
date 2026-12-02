import { MOOD_EXTRA, OUTFIT_SHAPES, STICKER_FOR_MOOD, outfitTransform, type Shape, type StickerId } from '@shared/oliverArt';
import type { OliverMood, OliverOutfit } from '@shared/types';
import joy from '../../../../assets/oliver/joy.png';
import calm from '../../../../assets/oliver/calm.png';
import sad from '../../../../assets/oliver/sad.png';
import angry from '../../../../assets/oliver/angry.png';
import celebrate from '../../../../assets/oliver/celebrate.png';

const STICKERS: Record<StickerId, string> = { joy, calm, sad, angry, celebrate };

function ShapeEl({ shape }: { shape: Shape }) {
  const stroke = 'stroke' in shape && shape.stroke ? { stroke: shape.stroke, strokeWidth: shape.strokeWidth ?? 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const } : {};
  switch (shape.kind) {
    case 'path':
      return <path d={shape.d} fill={shape.fill} opacity={shape.opacity} {...stroke} />;
    case 'circle':
      return <circle cx={shape.cx} cy={shape.cy} r={shape.r} fill={shape.fill} {...stroke} />;
    case 'ellipse':
      return (
        <ellipse
          cx={shape.cx}
          cy={shape.cy}
          rx={shape.rx}
          ry={shape.ry}
          fill={shape.fill}
          transform={shape.rotate ? `rotate(${shape.rotate} ${shape.cx} ${shape.cy})` : undefined}
          {...stroke}
        />
      );
    case 'rect':
      return <rect x={shape.x} y={shape.y} width={shape.width} height={shape.height} rx={shape.rx} fill={shape.fill} {...stroke} />;
    case 'text':
      return (
        <text x={shape.x} y={shape.y} fill={shape.fill} fontSize={shape.fontSize} fontWeight={shape.fontWeight} textAnchor="middle" fontFamily="system-ui, sans-serif">
          {shape.text}
        </text>
      );
  }
}

/** Oliver: adesivo da emoção + acessório da época desenhado sobre a cabeça. */
export function OliverAvatar({ mood, outfit, size = 140, className }: { mood: OliverMood; outfit: OliverOutfit; size?: number; className?: string }) {
  const sticker = STICKER_FOR_MOOD[mood];
  const shapes = outfit === 'none' ? [] : OUTFIT_SHAPES[outfit];
  const extra = MOOD_EXTRA[mood] ?? [];
  return (
    <svg viewBox="-30 -90 572 602" width={size} height={size} className={className} role="img" aria-label={`Oliver (${mood})`}>
      <image href={STICKERS[sticker]} x={0} y={0} width={512} height={512} />
      <g transform={outfitTransform(sticker)}>
        {shapes.map((s, i) => (
          <ShapeEl key={i} shape={s} />
        ))}
      </g>
      {extra.map((s, i) => (
        <ShapeEl key={`x${i}`} shape={s} />
      ))}
    </svg>
  );
}
