import React from 'react';

const AMBIENT_MARKS: Array<{
  char: string;
  left: string;
  top: string;
  size: string;
  color: string;
  duration: string;
  delay: string;
  mode: 'drift' | 'twinkle';
  desktopOnly?: boolean;
}> = [
  { char: '✦', left: '8%', top: '18%', size: 'text-sm', color: 'text-blush-300/70 dark:text-blush-300/45', duration: '4.6s', delay: '0s', mode: 'twinkle' },
  { char: '✦', left: '72%', top: '12%', size: 'text-xs', color: 'text-lavender-400/65 dark:text-lavender-300/45', duration: '3.9s', delay: '0.8s', mode: 'twinkle' },
  { char: '♥', left: '86%', top: '24%', size: 'text-xs', color: 'text-blush-300/65 dark:text-blush-400/35', duration: '12s', delay: '1.2s', mode: 'drift', desktopOnly: true },
  { char: '·', left: '24%', top: '76%', size: 'text-2xl', color: 'text-lavender-300/80 dark:text-lavender-300/45', duration: '14s', delay: '2.5s', mode: 'drift', desktopOnly: true },
  { char: '✦', left: '92%', top: '68%', size: 'text-sm', color: 'text-lavender-300/65 dark:text-lavender-200/40', duration: '5.1s', delay: '1.9s', mode: 'twinkle', desktopOnly: true },
  { char: '♥', left: '14%', top: '62%', size: 'text-[11px]', color: 'text-blush-300/55 dark:text-blush-300/30', duration: '13s', delay: '4.1s', mode: 'drift', desktopOnly: true },
  { char: '✦', left: '52%', top: '88%', size: 'text-xs', color: 'text-blush-300/50 dark:text-blush-200/35', duration: '4.8s', delay: '3.1s', mode: 'twinkle', desktopOnly: true },
];

export const AmbientBackdrop: React.FC = () => (
  <div
    className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    style={{ contain: 'strict' }}
    aria-hidden="true"
  >
    {/* Zero-blur radial-gradient aurora orbs (same soft glow, ~10x faster on iPhone GPU) */}
    <div
      className="absolute -left-24 -top-24 h-[420px] w-[420px] sm:h-[520px] sm:w-[520px]"
      style={{
        background:
          'radial-gradient(circle, rgba(242, 191, 209, 0.34) 0%, rgba(242, 191, 209, 0.08) 42%, transparent 72%)',
      }}
    />
    <div
      className="absolute -bottom-24 -right-24 h-[420px] w-[420px] sm:h-[540px] sm:w-[540px]"
      style={{
        background:
          'radial-gradient(circle, rgba(207, 192, 245, 0.34) 0%, rgba(207, 192, 245, 0.08) 42%, transparent 72%)',
      }}
    />

    {AMBIENT_MARKS.map((m, idx) => (
      <span
        key={idx}
        style={{
          left: m.left,
          top: m.top,
          animationDuration: m.duration,
          animationDelay: m.delay,
        }}
        className={`absolute select-none ${m.desktopOnly ? 'hidden sm:inline' : ''} ${m.size} ${m.color} ${
          m.mode === 'drift' ? 'animate-drift-particle' : 'animate-twinkle'
        }`}
      >
        {m.char}
      </span>
    ))}
  </div>
);
