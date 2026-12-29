import React from 'react';
import { useAtmosphere } from '../lib/atmosphere';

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

// Strictly capped at 10 GPU-only particles for buttery 60fps on iPhone
const RAIN_STREAKS = [
  { left: '6%', duration: '1.55s', delay: '0s', height: 'h-10' },
  { left: '16%', duration: '1.75s', delay: '0.4s', height: 'h-12' },
  { left: '27%', duration: '1.45s', delay: '0.9s', height: 'h-9' },
  { left: '38%', duration: '1.85s', delay: '0.2s', height: 'h-11' },
  { left: '49%', duration: '1.6s', delay: '0.7s', height: 'h-10' },
  { left: '60%', duration: '1.5s', delay: '1.1s', height: 'h-12' },
  { left: '71%', duration: '1.8s', delay: '0.3s', height: 'h-9' },
  { left: '81%', duration: '1.65s', delay: '0.8s', height: 'h-11' },
  { left: '90%', duration: '1.5s', delay: '0.5s', height: 'h-10' },
  { left: '96%', duration: '1.9s', delay: '1.2s', height: 'h-9' },
];

const SNOW_FLAKES = [
  { left: '8%', size: 'h-1.5 w-1.5', duration: '9.5s', delay: '0s' },
  { left: '19%', size: 'h-2 w-2', duration: '11.2s', delay: '1.4s' },
  { left: '29%', size: 'h-1.5 w-1.5', duration: '10.1s', delay: '2.8s' },
  { left: '41%', size: 'h-2 w-2', duration: '12.4s', delay: '0.7s' },
  { left: '52%', size: 'h-1.5 w-1.5', duration: '9.8s', delay: '3.5s' },
  { left: '62%', size: 'h-2.5 w-2.5', duration: '13.1s', delay: '1.9s' },
  { left: '73%', size: 'h-1.5 w-1.5', duration: '10.6s', delay: '0.3s' },
  { left: '82%', size: 'h-2 w-2', duration: '11.8s', delay: '2.2s' },
  { left: '91%', size: 'h-1.5 w-1.5', duration: '10.9s', delay: '4.1s' },
  { left: '34%', size: 'h-2 w-2', duration: '12.1s', delay: '5.0s' },
];

const NIGHT_STARS = [
  { left: '12%', top: '7%', duration: '3.6s', delay: '0s' },
  { left: '28%', top: '13%', duration: '4.4s', delay: '0.9s' },
  { left: '46%', top: '5%', duration: '3.9s', delay: '1.7s' },
  { left: '64%', top: '10%', duration: '4.8s', delay: '0.4s' },
  { left: '79%', top: '6%', duration: '3.4s', delay: '1.2s' },
  { left: '90%', top: '14%', duration: '4.2s', delay: '2.1s' },
  { left: '20%', top: '21%', duration: '5.0s', delay: '0.7s' },
  { left: '56%', top: '19%', duration: '4.1s', delay: '1.5s' },
];

export const AmbientBackdrop: React.FC = () => {
  const { effectivePhase, effectiveWeather } = useAtmosphere();

  // Whisper-soft 3rd radial aura tint — preserves original blush/lavender identity
  const skyTint =
    effectiveWeather === 'rain' || effectiveWeather === 'storm'
      ? 'radial-gradient(ellipse 90% 55% at 50% -6%, rgba(165, 200, 236, 0.24) 0%, rgba(196, 181, 253, 0.08) 48%, transparent 76%)'
      : effectiveWeather === 'snow'
        ? 'radial-gradient(ellipse 90% 55% at 50% -6%, rgba(214, 224, 252, 0.26) 0%, rgba(240, 244, 255, 0.1) 48%, transparent 76%)'
        : effectivePhase === 'sunset'
          ? 'radial-gradient(ellipse 88% 54% at 55% -6%, rgba(251, 182, 168, 0.24) 0%, rgba(244, 175, 206, 0.1) 50%, transparent 76%)'
          : effectivePhase === 'morning'
            ? 'radial-gradient(ellipse 85% 50% at 70% -8%, rgba(254, 226, 172, 0.24) 0%, rgba(249, 202, 214, 0.08) 50%, transparent 76%)'
            : effectivePhase === 'night'
              ? 'radial-gradient(ellipse 90% 55% at 50% -6%, rgba(167, 139, 250, 0.20) 0%, rgba(129, 140, 248, 0.07) 50%, transparent 76%)'
              : 'radial-gradient(ellipse 85% 48% at 72% -8%, rgba(253, 230, 182, 0.18) 0%, transparent 70%)';

  const isRainy = effectiveWeather === 'rain' || effectiveWeather === 'storm';
  const isSnowy = effectiveWeather === 'snow';
  const isCloudy = effectiveWeather === 'cloudy' || effectiveWeather === 'fog';
  const isClearDay = effectiveWeather === 'clear' && (effectivePhase === 'morning' || effectivePhase === 'afternoon');
  const isStarryNight = effectivePhase === 'night' && !isRainy && !isSnowy;

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{ contain: 'strict' }}
      aria-hidden="true"
    >
      {/* Original beloved pastel blush & lavender aurora orbs */}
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

      {/* Subtle time-of-day & live-weather atmospheric tint */}
      <div
        className="absolute inset-x-0 top-0 h-[55vh] transition-opacity duration-700"
        style={{ background: skyTint }}
      />

      {/* Daytime soft sun glow */}
      {isClearDay && (
        <div
          className="animate-weather-sun absolute -right-12 -top-12 h-64 w-64 sm:h-80 sm:w-80"
          style={{
            background:
              'radial-gradient(circle, rgba(254, 232, 176, 0.32) 0%, rgba(254, 215, 170, 0.08) 48%, transparent 74%)',
          }}
        />
      )}

      {/* Soft drifting cloud puffs */}
      {isCloudy && (
        <>
          <div
            className="animate-weather-cloud absolute left-[-8%] top-4 h-36 w-[55vw] opacity-55"
            style={{
              background:
                'radial-gradient(ellipse, rgba(226, 232, 245, 0.55) 0%, transparent 70%)',
            }}
          />
          <div
            className="animate-weather-cloud absolute right-[-10%] top-14 h-32 w-[50vw] opacity-45"
            style={{
              animationDelay: '-9s',
              background:
                'radial-gradient(ellipse, rgba(222, 216, 248, 0.5) 0%, transparent 70%)',
            }}
          />
          <div
            className="animate-weather-cloud absolute left-[24%] top-24 h-28 w-[44vw] opacity-35"
            style={{
              animationDelay: '-4s',
              background:
                'radial-gradient(ellipse, rgba(241, 245, 249, 0.45) 0%, transparent 70%)',
            }}
          />
        </>
      )}

      {/* Rain streaks (≤ 10 GPU-only elements) */}
      {isRainy &&
        RAIN_STREAKS.map((drop, idx) => (
          <span
            key={`rain-${idx}`}
            style={{
              left: drop.left,
              top: 0,
              animationDuration: drop.duration,
              animationDelay: drop.delay,
            }}
            className={`animate-weather-rain absolute w-[1.5px] rounded-full bg-gradient-to-b from-transparent via-sky-300/60 to-lavender-300/75 dark:via-sky-200/45 dark:to-lavender-200/55 ${drop.height}`}
          />
        ))}

      {/* Snowflakes (≤ 10 GPU-only elements) */}
      {isSnowy &&
        SNOW_FLAKES.map((flake, idx) => (
          <span
            key={`snow-${idx}`}
            style={{
              left: flake.left,
              top: 0,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
              boxShadow: '0 0 8px rgba(255, 255, 255, 0.85)',
            }}
            className={`animate-weather-snow absolute rounded-full bg-white/90 dark:bg-lavender-100/80 ${flake.size}`}
          />
        ))}

      {/* Night starlight specks */}
      {isStarryNight &&
        NIGHT_STARS.map((star, idx) => (
          <span
            key={`star-${idx}`}
            style={{
              left: star.left,
              top: star.top,
              animationDuration: star.duration,
              animationDelay: star.delay,
            }}
            className="animate-twinkle absolute select-none text-[10px] text-lavender-400/65 dark:text-amber-100/70"
          >
            {idx % 2 === 0 ? '✦' : '·'}
          </span>
        ))}

      {/* Original subtle sparkling hearts & stars */}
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
};
