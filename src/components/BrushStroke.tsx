import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Ink-brush strokes in the style of the Yadav Bandhu logo (tapered saffron swooshes).
 * The stroke is "painted" on: a thick path inside an SVG mask animates from 0 → 100 %.
 */
export type BrushVariant = 'underline' | 'arc' | 'swoosh' | 'wave';
type Tone = 'saffron' | 'brown' | 'cream';

interface Shape {
  viewBox: [number, number];
  /** filled, tapered brush body */
  body: string;
  /** centre line used by the reveal mask */
  centre: string;
  maskWidth: number;
  /** dry-brush streaks */
  streaks: string[];
}

const SHAPES: Record<BrushVariant, Shape> = {
  underline: {
    viewBox: [600, 70],
    body: 'M4 46 C 90 14, 210 8, 330 22 C 440 34, 520 30, 596 8 C 566 42, 484 64, 362 60 C 232 56, 110 68, 4 46 Z',
    centre: 'M0 42 C 120 26, 300 24, 600 28',
    maskWidth: 80,
    streaks: ['M30 50 C 150 40, 300 44, 470 40', 'M120 30 C 220 22, 340 26, 430 24'],
  },
  swoosh: {
    viewBox: [700, 170],
    body: 'M4 122 C 120 154, 262 152, 384 102 C 474 64, 586 40, 696 62 C 602 70, 520 92, 440 126 C 330 172, 150 178, 4 122 Z',
    centre: 'M0 130 C 140 158, 270 142, 380 102 C 480 64, 590 52, 700 62',
    maskWidth: 130,
    streaks: ['M60 132 C 190 150, 300 132, 420 98', 'M250 120 C 360 100, 470 70, 600 62'],
  },
  arc: {
    viewBox: [420, 420],
    body: 'M14 380 C 6 176, 150 34, 410 16 C 224 70, 104 184, 76 384 C 58 400, 28 396, 14 380 Z',
    centre: 'M44 392 C 30 200, 170 56, 412 20',
    maskWidth: 120,
    streaks: ['M30 330 C 36 200, 140 80, 330 30', 'M52 340 C 60 230, 150 120, 280 70'],
  },
  wave: {
    viewBox: [900, 120],
    body: 'M2 70 C 150 20, 300 20, 450 62 C 600 104, 760 100, 898 40 C 770 112, 600 124, 440 82 C 300 46, 150 52, 2 70 Z',
    centre: 'M0 66 C 150 32, 300 36, 450 70 C 600 104, 760 84, 900 44',
    maskWidth: 90,
    streaks: ['M60 66 C 190 40, 300 46, 430 74', 'M470 82 C 600 106, 730 96, 840 62'],
  },
};

const GRADIENTS: Record<Tone, string[]> = {
  saffron: ['#f6a04a', '#e87518', '#b93d05'],
  brown: ['#8a4a33', '#6a3626', '#512c20'],
  cream: ['#fffaf2', '#fff2de', '#ffe1bd'],
};

interface BrushStrokeProps {
  variant?: BrushVariant;
  tone?: Tone;
  className?: string;
  /** seconds */
  delay?: number;
  duration?: number;
  /** animate on mount (hero) instead of when scrolled into view */
  immediate?: boolean;
  opacity?: number;
}

export default function BrushStroke({ variant = 'underline', tone = 'saffron', className = '', delay = 0, duration = 1.1, immediate = false, opacity = 1 }: BrushStrokeProps) {
  const uid = useId().replace(/:/g, '');
  const reduce = useReducedMotion();
  const shape = SHAPES[variant];
  const [w, h] = shape.viewBox;
  const [c1, c2, c3] = GRADIENTS[tone];

  const paint = {
    initial: { pathLength: reduce ? 1 : 0 },
    ...(immediate ? { animate: { pathLength: 1 } } : { whileInView: { pathLength: 1 }, viewport: { once: true, margin: '-40px' } }),
    transition: { duration: reduce ? 0 : duration, delay, ease: [0.45, 0, 0.2, 1] as const },
  };

  return (
    <svg className={`brush brush--${variant} ${className}`} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false" style={{ opacity }}>
      <defs>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c1} />
          <stop offset="0.55" stopColor={c2} />
          <stop offset="1" stopColor={c3} />
        </linearGradient>
        <mask id={`m${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
          <motion.path d={shape.centre} fill="none" stroke="#fff" strokeWidth={shape.maskWidth} strokeLinecap="round" {...paint} />
        </mask>
      </defs>
      <g mask={`url(#m${uid})`}>
        <path d={shape.body} fill={`url(#g${uid})`} />
        {shape.streaks.map((d) => (
          <path key={d} d={d} fill="none" stroke={`url(#g${uid})`} strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        ))}
      </g>
    </svg>
  );
}

/** A few ink drops that pop in, like the splatter around a brush stroke. */
export function InkDrops({ className = '', tone = 'saffron' }: { className?: string; tone?: Tone }) {
  const reduce = useReducedMotion();
  const drops = [
    { cx: 14, cy: 20, r: 7 },
    { cx: 44, cy: 8, r: 4 },
    { cx: 40, cy: 44, r: 3 },
    { cx: 74, cy: 28, r: 5 },
  ];
  const fill = GRADIENTS[tone][1];
  return (
    <svg className={className} viewBox="0 0 90 56" aria-hidden="true" focusable="false">
      {drops.map((d, i) => (
        <motion.circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill={fill}
          initial={{ scale: reduce ? 1 : 0, opacity: reduce ? 1 : 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5 + i * 0.12, type: 'spring', stiffness: 260, damping: 14 }}
          style={{ transformOrigin: `${d.cx}px ${d.cy}px` }}
        />
      ))}
    </svg>
  );
}
