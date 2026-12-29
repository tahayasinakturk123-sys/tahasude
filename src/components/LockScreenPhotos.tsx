import React, { useMemo } from 'react';

interface LockScreenPhotosProps {
  vivid?: boolean;
}

interface PhotoCardItem {
  src: string;
  caption: string;
}

const PHOTO_BANK: PhotoCardItem[] = [
  { src: './lockscreen/01.jpg', caption: 'biz 💕' },
  { src: './lockscreen/02.jpg', caption: '20.01 ✨' },
  { src: './lockscreen/03.jpg', caption: 'en güzel an' },
  { src: './lockscreen/04.jpg', caption: 'sonsuz 🤍' },
  { src: './lockscreen/05.jpg', caption: 'gülüşün 🌸' },
  { src: './lockscreen/06.jpg', caption: 'kalbim 💗' },
  { src: './lockscreen/07.jpg', caption: 'canım' },
  { src: './lockscreen/08.jpg', caption: 'hep sen' },
  { src: './lockscreen/09.jpg', caption: 'evrenimiz 💫' },
  { src: './lockscreen/10.jpg', caption: 'bizim hikâye' },
  { src: './lockscreen/11.jpg', caption: 'iyi ki 🎀' },
  { src: './lockscreen/12.jpg', caption: 'mutluluk' },
  { src: './lockscreen/13.jpg', caption: 'sen & ben' },
  { src: './lockscreen/14.jpg', caption: 'çok seviyorum' },
  { src: './lockscreen/15.jpg', caption: 'taha ♥ asude' },
];

// 15 hand-scattered lanes spanning left edge, mid-scattered, and right edge
// Staggered negative delays ensure Polaroids are already mid-screen on frame 0
const LANES: Array<{
  left: string;
  widthClass: string;
  tilt: string;
  sway: string;
  duration: string;
  delay: string;
  tapeClass: string;
  edge: boolean;
}> = [
  { left: '2%', widthClass: 'w-[84px] sm:w-[126px]', tilt: '-9deg', sway: '14px', duration: '30s', delay: '-4s', tapeClass: 'bg-blush-200/80', edge: true },
  { left: '78%', widthClass: 'w-[88px] sm:w-[132px]', tilt: '8deg', sway: '-16px', duration: '34s', delay: '-11s', tapeClass: 'bg-lavender-200/80', edge: true },
  { left: '16%', widthClass: 'w-[76px] sm:w-[114px]', tilt: '6deg', sway: '12px', duration: '36s', delay: '-19s', tapeClass: 'bg-amber-200/75', edge: false },
  { left: '66%', widthClass: 'w-[78px] sm:w-[116px]', tilt: '-7deg', sway: '-12px', duration: '28s', delay: '-2s', tapeClass: 'bg-rose-200/80', edge: false },
  { left: '4%', widthClass: 'w-[92px] sm:w-[138px]', tilt: '7deg', sway: '18px', duration: '33s', delay: '-25s', tapeClass: 'bg-lavender-200/80', edge: true },
  { left: '84%', widthClass: 'w-[82px] sm:w-[120px]', tilt: '-8deg', sway: '-14px', duration: '29s', delay: '-16s', tapeClass: 'bg-blush-200/80', edge: true },
  { left: '34%', widthClass: 'w-[76px] sm:w-[110px]', tilt: '-5deg', sway: '10px', duration: '38s', delay: '-8s', tapeClass: 'bg-emerald-100/85', edge: false },
  { left: '54%', widthClass: 'w-[78px] sm:w-[114px]', tilt: '8deg', sway: '-10px', duration: '35s', delay: '-29s', tapeClass: 'bg-amber-200/75', edge: false },
  { left: '1%', widthClass: 'w-[82px] sm:w-[124px]', tilt: '-6deg', sway: '12px', duration: '31s', delay: '-14s', tapeClass: 'bg-rose-200/80', edge: true },
  { left: '74%', widthClass: 'w-[92px] sm:w-[136px]', tilt: '6deg', sway: '-16px', duration: '37s', delay: '-23s', tapeClass: 'bg-sky-100/85', edge: true },
  { left: '22%', widthClass: 'w-[80px] sm:w-[118px]', tilt: '-10deg', sway: '15px', duration: '32s', delay: '-31s', tapeClass: 'bg-blush-200/80', edge: false },
  { left: '61%', widthClass: 'w-[82px] sm:w-[122px]', tilt: '5deg', sway: '-12px', duration: '34s', delay: '-6s', tapeClass: 'bg-lavender-200/80', edge: false },
  { left: '8%', widthClass: 'w-[86px] sm:w-[128px]', tilt: '9deg', sway: '14px', duration: '36s', delay: '-21s', tapeClass: 'bg-amber-200/75', edge: true },
  { left: '82%', widthClass: 'w-[84px] sm:w-[128px]', tilt: '-6deg', sway: '-14px', duration: '31s', delay: '-27s', tapeClass: 'bg-emerald-100/85', edge: true },
  { left: '44%', widthClass: 'w-[78px] sm:w-[116px]', tilt: '-4deg', sway: '12px', duration: '35s', delay: '-17s', tapeClass: 'bg-blush-200/80', edge: false },
];

const MICRO_STICKERS = [
  { char: '♥', left: '12%', duration: '24s', delay: '-3s', size: 'text-base text-blush-400/75' },
  { char: '✦', left: '88%', duration: '27s', delay: '-12s', size: 'text-sm text-lavender-400/75' },
  { char: '🐾', left: '28%', duration: '29s', delay: '-19s', size: 'text-sm opacity-75' },
  { char: '💌', left: '72%', duration: '26s', delay: '-7s', size: 'text-sm opacity-70' },
  { char: '🌸', left: '5%', duration: '31s', delay: '-22s', size: 'text-sm opacity-75' },
  { char: '✨', left: '93%', duration: '25s', delay: '-15s', size: 'text-sm opacity-75' },
];

function shuffleItems<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const LockScreenPhotos: React.FC<LockScreenPhotosProps> = ({ vivid = false }) => {
  const shuffledPhotos = useMemo(() => shuffleItems(PHOTO_BANK), []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ contain: 'strict' }}
      aria-hidden="true"
    >
      {/* 15 unique drifting mini Polaroids */}
      {shuffledPhotos.map((photo, idx) => {
        const lane = LANES[idx % LANES.length];
        const cardOpacity = vivid ? 0.98 : lane.edge ? 0.88 : 0.42;
        return (
          <div
            key={photo.src}
            className={`animate-polaroid-fall absolute top-0 ${lane.widthClass}`}
            style={
              {
                left: lane.left,
                animationDuration: lane.duration,
                animationDelay: lane.delay,
                '--tilt': lane.tilt,
                '--sway': lane.sway,
                '--card-opacity': String(cardOpacity),
              } as React.CSSProperties
            }
          >
            <div className="relative rounded-xl bg-white/95 p-1 pb-3 shadow-lg shadow-stone-900/10 ring-1 ring-white/90 dark:bg-night-800/90 dark:shadow-black/45 dark:ring-white/15">
              {/* Tiny pastel washi tape strip */}
              <span
                className={`absolute -top-1.5 left-1/2 h-2.5 w-7 -translate-x-1/2 rotate-[-3deg] rounded-[2px] ${lane.tapeClass}`}
              />
              <img
                src={photo.src}
                alt=""
                loading="eager"
                decoding="async"
                className="aspect-[3/4] w-full rounded-lg object-cover"
              />
              <p className="mt-1 truncate text-center font-display text-[10px] italic leading-none text-stone-500 dark:text-stone-300 sm:text-[11px]">
                {photo.caption}
              </p>
            </div>
          </div>
        );
      })}

      {/* 6 delicate drifting mini-stickers */}
      {MICRO_STICKERS.map((s, idx) => (
        <span
          key={`sticker-${idx}`}
          className={`animate-polaroid-fall absolute top-0 select-none ${s.size}`}
          style={
            {
              left: s.left,
              animationDuration: s.duration,
              animationDelay: s.delay,
              '--tilt': '-6deg',
              '--sway': idx % 2 === 0 ? '14px' : '-14px',
              '--card-opacity': vivid ? '0.95' : '0.75',
            } as React.CSSProperties
          }
        >
          {s.char}
        </span>
      ))}

      {/* Soft central readability scrim (smoothly fades away in cinema peek mode) */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          vivid ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          background:
            'radial-gradient(ellipse 68% 62% at 50% 52%, rgba(253, 251, 247, 0.72) 0%, rgba(253, 251, 247, 0.34) 55%, rgba(253, 251, 247, 0.06) 100%)',
        }}
      />
      <div
        className={`absolute inset-0 hidden transition-opacity duration-500 dark:block ${
          vivid ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          background:
            'radial-gradient(ellipse 68% 62% at 50% 52%, rgba(14, 11, 22, 0.74) 0%, rgba(14, 11, 22, 0.36) 58%, rgba(14, 11, 22, 0.08) 100%)',
        }}
      />
    </div>
  );
};
