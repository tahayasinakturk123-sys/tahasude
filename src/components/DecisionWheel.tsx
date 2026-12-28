import React, { useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { triggerConfetti, triggerFloatingHearts } from '../lib/confetti';

export interface WheelSliceItem {
  id: string;
  label: string;
  category?: string;
}

interface DecisionWheelProps {
  items: WheelSliceItem[];
  onWinner: (item: WheelSliceItem) => void;
}

const SLICE_COLORS = [
  '#F9DCE6', // blush
  '#E4DBFA', // lavender
  '#FCEBD4', // warm cream peach
  '#D6F1E8', // pastel mint
  '#F2BFD1', // rose blush
  '#CFC0F5', // soft purple
  '#FBE4EC', // light pink
  '#DCEBFA', // baby sky
  '#EAE3FC', // lilac
  '#F6E8D5', // latte
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function truncateLabel(text: string, maxLen: number): string {
  const clean = text.trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

export const DecisionWheel: React.FC<DecisionWheelProps> = ({ items, onWinner }) => {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const tickTimerRef = useRef<number | null>(null);

  const slices = useMemo(() => items.slice(0, 10), [items]);
  const count = slices.length;
  const sliceAngle = count > 0 ? 360 / count : 360;

  const playTick = () => {
    if (!soundOn) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 620 + Math.random() * 140;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.035);
      window.setTimeout(() => void ctx.close().catch(() => {}), 80);
    } catch {
      // Audio optional
    }
  };

  const handleSpin = () => {
    if (spinning || count < 2) return;
    setSpinning(true);

    const winnerIdx = Math.floor(Math.random() * count);
    // Center angle of the winning slice measured clockwise from 12 o'clock
    const winnerCenter = winnerIdx * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.5);
    const targetMod = (360 - ((winnerCenter + jitter) % 360)) % 360;

    const currentMod = ((rotation % 360) + 360) % 360;
    const deltaToTarget = (targetMod - currentMod + 360) % 360;
    const nextRotation = rotation + 360 * 5 + deltaToTarget;
    setRotation(nextRotation);

    let tickCount = 0;
    if (tickTimerRef.current) window.clearInterval(tickTimerRef.current);
    tickTimerRef.current = window.setInterval(() => {
      tickCount += 1;
      playTick();
      if (tickCount >= 12 && tickTimerRef.current) {
        window.clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
      }
    }, 210);

    window.setTimeout(() => {
      if (tickTimerRef.current) {
        window.clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
      }
      setSpinning(false);
      triggerConfetti(2000);
      triggerFloatingHearts();
      onWinner(slices[winnerIdx]);
    }, 4250);
  };

  const size = 300;
  const center = size / 2;
  const radius = 140;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex w-full max-w-[300px] items-center justify-center sm:max-w-[320px]">
        {/* Top Pointer */}
        <div
          className="pointer-events-none absolute -top-2.5 left-1/2 z-20 -translate-x-1/2 drop-shadow-md"
          aria-hidden="true"
        >
          <div className="h-0 w-0 border-l-[11px] border-r-[11px] border-t-[20px] border-l-transparent border-r-transparent border-t-blush-500" />
        </div>

        {/* SVG Wheel */}
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-auto w-full select-none drop-shadow-lg"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning
              ? 'transform 4.2s cubic-bezier(0.14, 0.88, 0.22, 1)'
              : 'none',
          }}
          role="img"
          aria-label="Karar çarkı"
        >
          <circle cx={center} cy={center} r={radius + 5} fill="#ffffff" fillOpacity="0.85" />
          {slices.map((slice, i) => {
            const start = i * sliceAngle;
            const end = start + sliceAngle;
            const mid = start + sliceAngle / 2;
            const labelPos = polarToCartesian(center, center, radius * 0.62, mid);
            const textAngle = mid - 90;
            const flip = mid > 90 && mid < 270;
            return (
              <g key={slice.id}>
                <path
                  d={describeSlice(center, center, radius, start, end)}
                  fill={SLICE_COLORS[i % SLICE_COLORS.length]}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  fill="#44403c"
                  fontSize={count >= 8 ? '10' : '11.5'}
                  fontWeight="600"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${flip ? textAngle + 180 : textAngle} ${labelPos.x} ${labelPos.y})`}
                >
                  {truncateLabel(slice.label, count >= 8 ? 13 : 16)}
                </text>
              </g>
            );
          })}
          <circle cx={center} cy={center} r="32" fill="#ffffff" />
        </svg>

        {/* Center Spin Button */}
        <button
          type="button"
          disabled={spinning || count < 2}
          onClick={handleSpin}
          className="absolute z-10 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-blush-400 to-lavender-500 text-xs font-bold text-white shadow-lg shadow-blush-300/50 transition hover:scale-105 active:scale-95 disabled:opacity-60"
        >
          {spinning ? '•••' : 'Çevir'}
        </button>
      </div>

      <div className="mt-3 flex items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
        <span>{spinning ? 'Çark dönüyor, heyecanlı! ✨' : 'Ortadaki "Çevir" butonuna dokun'}</span>
        <button
          type="button"
          onClick={() => setSoundOn((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-[11px] font-medium text-stone-600 transition hover:bg-white dark:bg-white/10 dark:text-stone-300"
          title={soundOn ? 'Sesi kapat' : 'Sesi aç'}
        >
          {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
};
