import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Delete } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { formatTurkishDate, getTodayIso } from '../lib/dateUtils';
import { triggerFloatingHearts, triggerSparkleBurst } from '../lib/confetti';
import { useAtmosphere } from '../lib/atmosphere';
import {
  getPetLevelInfo,
  type CouplePetRecord,
  type PuppyAccessory,
  type PuppyBreed,
  type PuppyCollar,
  type PuppyMood,
} from '../lib/couplePet';
import { AmbientBackdrop } from './AmbientBackdrop';
import { LockScreenPhotos } from './LockScreenPhotos';
import { PuppyAvatar } from './PuppyAvatar';

type ProfileName = 'Taha' | 'Asude';

const LOCK_WHISPERS = [
  'Bazı hikâyeler sadece iki kişilik yazılır… 💕',
  'En güzel yer: senin olduğun yer ✨',
  'Her anımız bu küçük evrende saklı 🐾',
  'İyi ki yollarımız 20 Ocak’ta kesişti 💫',
  'Birlikte biriktirdiğimiz her gülüş sonsuza dek bizim 🌸',
  'Seninle sıradan günler bile masal gibi 🤍',
  'Kalbim hep senin adınla çarpıyor ♥',
  'Yıllar sonra bu fotoğraflara bakıp yine gülümseyeceğiz 🎞️',
  'Günün en tatlı anı: sana kavuştuğum an 🥹',
  'Küçük evrenimiz, kocaman aşkımız 💖',
];

const LAST_PROFILE_KEY = 'olu_last_profile_v1';
const RELATIONSHIP_START_MS = new Date('2026-01-20T23:22:00').getTime();
const PASSCODE_LENGTH = 6;
const KEYPAD_NUMS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

function readLastProfile(): ProfileName {
  if (typeof window === 'undefined') return 'Taha';
  try {
    return localStorage.getItem(LAST_PROFILE_KEY) === 'Asude' ? 'Asude' : 'Taha';
  } catch {
    return 'Taha';
  }
}

function writeLastProfile(name: ProfileName) {
  try {
    localStorage.setItem(LAST_PROFILE_KEY, name);
  } catch {
    // ignore
  }
}

function readAnyCachedPet(): {
  name: string;
  breed: PuppyBreed;
  accessory: PuppyAccessory;
  collarColor: PuppyCollar;
  level: number;
} {
  const fallback = {
    name: 'Tiramisu',
    breed: 'corgi' as PuppyBreed,
    accessory: 'bow' as PuppyAccessory,
    collarColor: 'blush' as PuppyCollar,
    level: 1,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('olu_couple_pet_')) {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Partial<CouplePetRecord>;
        if (parsed?.breed) {
          return {
            name: parsed.name || 'Tiramisu',
            breed: parsed.breed,
            accessory: parsed.accessory || 'bow',
            collarColor: parsed.collar_color || 'blush',
            level: getPetLevelInfo(parsed.xp || 0).level,
          };
        }
      }
    }
  } catch {
    // ignore
  }
  return fallback;
}

function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export const AuthOnboarding: React.FC = () => {
  const { applySession, showToast } = useUniverse();
  const { weather, effectiveWeather, effectivePhase } = useAtmosphere();

  const petSnapshot = useMemo(() => readAnyCachedPet(), []);
  const [profile, setProfile] = useState<ProfileName>(() => readLastProfile());
  const [digits, setDigits] = useState('');
  const [busy, setBusy] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [errorNote, setErrorNote] = useState('');
  const [mood, setMood] = useState<PuppyMood>('idle');
  const [bouncing, setBouncing] = useState(false);
  const [customBubble, setCustomBubble] = useState<string | null>(null);
  const [clock, setClock] = useState(() => formatClock(new Date()));
  const [peekPhotos, setPeekPhotos] = useState(false);
  const whisper = useMemo(
    () => LOCK_WHISPERS[Math.floor(Math.random() * LOCK_WHISPERS.length)],
    [],
  );

  const moodTimerRef = useRef<number | null>(null);
  const bounceTimerRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const busyRef = useRef(false);

  const dear = profile === 'Taha' ? 'Babacım' : 'Annecim';
  const daysTogether = useMemo(() => {
    const diff = Date.now() - RELATIONSHIP_START_MS;
    return Math.max(1, Math.floor(diff / 86_400_000));
  }, []);
  const todayIso = getTodayIso();

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatClock(new Date())), 15_000);
    return () => {
      window.clearInterval(id);
      if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
      if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current);
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    };
  }, []);

  const animatePuppy = useCallback((nextMood: PuppyMood, durationMs = 1800) => {
    if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
    if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current);
    setMood(nextMood);
    setBouncing(false);
    window.requestAnimationFrame(() => setBouncing(true));
    bounceTimerRef.current = window.setTimeout(() => setBouncing(false), 650);
    moodTimerRef.current = window.setTimeout(() => {
      setMood('idle');
      setCustomBubble(null);
    }, durationMs);
  }, []);

  const handleSelectProfile = useCallback(
    (next: ProfileName) => {
      if (busyRef.current) return;
      setProfile(next);
      writeLastProfile(next);
      setDigits('');
      setErrorNote('');
      const nextDear = next === 'Taha' ? 'Babacım' : 'Annecim';
      setCustomBubble(`${nextDear}! Şifreni gir de hemen kavuşalım 🐾`);
      animatePuppy('happy', 1900);
    },
    [animatePuppy],
  );

  const attemptLogin = useCallback(
    async (code: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setErrorNote('');
      try {
        const session = await dataService.signIn(profile, code);
        setMood('love');
        setBouncing(true);
        setCustomBubble(`Yaşasın! Hoş geldin ${dear} 💕`);
        triggerFloatingHearts();
        showToast(`Hoş geldin ${session.user?.display_name || profile}!`, 'romantic');
        await applySession(session);
      } catch {
        setShaking(true);
        setErrorNote('Şifre tutmadı, tekrar dene');
        setCustomBubble(`Hııı! Şifre tutmadı ${dear}, tekrar dene bakalım 🐾`);
        animatePuppy('giggle', 2100);
        if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
        clearTimerRef.current = window.setTimeout(() => {
          setShaking(false);
          setDigits('');
        }, 560);
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [profile, dear, applySession, showToast, animatePuppy],
  );

  const handleDigit = useCallback(
    (d: string) => {
      if (busyRef.current) return;
      setErrorNote('');
      setDigits((prev) => {
        if (prev.length >= PASSCODE_LENGTH) return prev;
        const next = prev + d;
        if (next.length === 4 || next.length === 5) {
          setMood('beg');
          setCustomBubble(`Az kaldı ${dear}! 🥹`);
        }
        if (next.length === PASSCODE_LENGTH) {
          void attemptLogin(next);
        }
        return next;
      });
    },
    [dear, attemptLogin],
  );

  const handleBackspace = useCallback(() => {
    if (busyRef.current) return;
    setErrorNote('');
    setDigits((prev) => {
      const next = prev.slice(0, -1);
      if (next.length < 4 && mood === 'beg') {
        setMood('idle');
        setCustomBubble(null);
      }
      return next;
    });
  }, [mood]);

  const handleClearOrHeart = useCallback(
    (e?: React.MouseEvent<HTMLButtonElement>) => {
      if (busyRef.current) return;
      if (digits.length > 0) {
        setDigits('');
        setErrorNote('');
        setMood('idle');
        setCustomBubble(null);
        return;
      }
      if (e) {
        triggerFloatingHearts(e.clientX, e.clientY);
        triggerSparkleBurst(e.clientX, e.clientY);
      }
      setCustomBubble(`Muah! ${dear} seni çok seviyorum 💋`);
      animatePuppy('kiss', 2000);
    },
    [digits.length, dear, animatePuppy],
  );

  // Desktop keyboard support (0-9, Backspace, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClearOrHeart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace, handleClearOrHeart]);

  const weatherBadge =
    weather && effectiveWeather !== 'clear'
      ? `${weather.emoji} ${weather.tempC}°C`
      : weather
        ? `${effectivePhase === 'night' ? '🌙' : weather.emoji} ${weather.tempC}°C`
        : effectivePhase === 'night'
          ? '🌙'
          : '✨';

  const activeBubble =
    customBubble ||
    `Hoş geldin ${dear}! Şifreni gir de kavuşalım 🐾`;

  const displayMood: PuppyMood = busy && mood !== 'love' ? 'love' : mood;

  return (
    <div
      className="relative flex min-h-[100dvh] flex-col items-center justify-between overflow-hidden px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.75rem,env(safe-area-inset-top))]"
      onClick={() => {
        if (peekPhotos) setPeekPhotos(false);
      }}
    >
      <AmbientBackdrop />
      <LockScreenPhotos vivid={peekPhotos} />

      {/* Top-right cinema peek toggle */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setPeekPhotos((v) => !v);
        }}
        className="fixed right-3.5 top-[max(0.85rem,env(safe-area-inset-top))] z-30 inline-flex items-center gap-1 rounded-full border border-white/85 bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-stone-700 shadow-sm transition hover:bg-white active:scale-95 dark:border-white/15 dark:bg-night-800/80 dark:text-stone-100"
        title="Fotoğrafları tam ekran izle"
      >
        <span>{peekPhotos ? '✕ Şifreye Dön' : '📸 İzle'}</span>
      </button>

      {/* Top iOS Lock Screen Clock & Date */}
      <header
        className={`relative z-10 flex w-full max-w-sm flex-col items-center text-center transition-opacity duration-500 animate-fade-up ${
          peekPhotos ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <p className="text-xs font-semibold tracking-wide text-stone-500 dark:text-stone-300">
          {formatTurkishDate(todayIso, false)}
        </p>
        <div className="mt-0.5 font-display text-[56px] font-bold leading-none tracking-tight text-stone-900/90 tabular-nums dark:text-white sm:text-[64px]">
          {clock}
        </div>
        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-3 py-1 text-[11px] font-semibold text-stone-600 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-stone-200">
          <span>{weatherBadge}</span>
          <span className="opacity-40">·</span>
          <span>20 Ocak’tan beri {daysTogether} gün 💕</span>
        </div>
      </header>

      {/* Center: Doorstep Tiramisu + Profile Switcher + 6-Dot Passcode */}
      <div
        className={`relative z-10 my-auto flex w-full max-w-[320px] flex-col items-center py-3 transition-opacity duration-500 animate-card-enter ${
          peekPhotos ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        {/* Doorstep Tiramisu & Speech Bubble */}
        <div className="flex flex-col items-center">
          <div
            key={activeBubble}
            className="animate-tab-enter relative mb-1 max-w-[270px] rounded-2xl border border-white/85 bg-white/90 px-3.5 py-1.5 text-center text-[11.5px] font-medium leading-snug text-stone-700 shadow-sm dark:border-white/15 dark:bg-night-800/90 dark:text-stone-100"
          >
            {activeBubble}
            <span
              className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-white/90 dark:bg-night-800/85"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            onClick={(e) => {
              triggerFloatingHearts(e.clientX, e.clientY);
              setCustomBubble(`Muah! ${dear}, seni çok seviyorum 💋`);
              animatePuppy('kiss', 2000);
            }}
            className="cursor-pointer focus:outline-none active:scale-95 transition-transform"
            aria-label={`${petSnapshot.name}’ya dokun`}
          >
            <PuppyAvatar
              breed={petSnapshot.breed}
              accessory={petSnapshot.accessory}
              collarColor={petSnapshot.collarColor}
              mood={displayMood}
              bouncing={bouncing}
              level={petSnapshot.level}
              className="h-24 w-28 sm:h-28 sm:w-32"
            />
          </button>
        </div>

        {/* Taha / Asude Segmented Glass Profile Switcher */}
        <div
          className="relative mt-2 grid w-48 grid-cols-2 rounded-full border border-white/85 bg-white/65 p-1 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10"
          role="tablist"
          aria-label="Profil seçimi"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-full bg-gradient-to-r from-blush-300/90 to-lavender-300/90 shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:from-blush-500/45 dark:to-lavender-500/45"
            style={{
              transform: `translate3d(${profile === 'Taha' ? 0 : 100}%, 0, 0)`,
            }}
          />
          {(['Taha', 'Asude'] as ProfileName[]).map((name) => {
            const active = profile === name;
            return (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectProfile(name)}
                className={`relative z-10 rounded-full py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'text-stone-900 dark:text-white'
                    : 'text-stone-500 hover:text-stone-700 dark:text-stone-300'
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>

        {/* 6-Dot Passcode Indicator */}
        <div
          className={`mt-4 flex items-center justify-center gap-3.5 ${shaking ? 'animate-shake' : ''}`}
          aria-label={`Girilen hane: ${digits.length} / ${PASSCODE_LENGTH}`}
        >
          {Array.from({ length: PASSCODE_LENGTH }).map((_, i) => {
            const filled = i < digits.length;
            return (
              <span
                key={i}
                className={`h-3.5 w-3.5 rounded-full border transition-all duration-150 ${
                  filled
                    ? 'scale-110 border-blush-400 bg-gradient-to-br from-blush-400 to-lavender-400 shadow-sm shadow-blush-300/60 dark:border-blush-300'
                    : 'border-stone-400/50 bg-white/40 dark:border-white/35 dark:bg-white/10'
                }`}
              />
            );
          })}
        </div>

        {/* Subtle Error / Busy Caption */}
        <p className="mt-2 h-4 text-center text-[11px] font-semibold text-rose-500 dark:text-rose-300">
          {busy ? 'Evrenimiz açılıyor...' : errorNote}
        </p>

        {/* iOS Translucent Glass Circular Numeric Keypad */}
        <div className="mt-2 grid w-full max-w-[270px] grid-cols-3 justify-items-center gap-x-5 gap-y-3">
          {KEYPAD_NUMS.map((num) => (
            <button
              key={num}
              type="button"
              disabled={busy}
              onClick={() => handleDigit(num)}
              className="flex h-[64px] w-[64px] select-none items-center justify-center rounded-full border border-white/80 bg-white/80 font-display text-2xl font-semibold text-stone-800 shadow-sm transition-transform duration-100 hover:bg-white/95 active:scale-90 active:bg-blush-100/90 disabled:opacity-60 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/15 dark:active:bg-white/25 sm:h-[68px] sm:w-[68px]"
            >
              {num}
            </button>
          ))}

          {/* Bottom Left: Clear when typing, Heart when empty */}
          <button
            type="button"
            disabled={busy}
            onClick={handleClearOrHeart}
            aria-label={digits.length > 0 ? 'Temizle' : 'Kalp gönder'}
            className="flex h-[64px] w-[64px] select-none items-center justify-center rounded-full text-sm font-semibold text-stone-600 transition-transform duration-100 hover:bg-white/40 active:scale-90 dark:text-stone-300 dark:hover:bg-white/10 sm:h-[68px] sm:w-[68px]"
          >
            {digits.length > 0 ? 'Temizle' : '♥'}
          </button>

          {/* Bottom Center: 0 */}
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDigit('0')}
            className="flex h-[64px] w-[64px] select-none items-center justify-center rounded-full border border-white/80 bg-white/80 font-display text-2xl font-semibold text-stone-800 shadow-sm transition-transform duration-100 hover:bg-white/95 active:scale-90 active:bg-blush-100/90 disabled:opacity-60 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/15 dark:active:bg-white/25 sm:h-[68px] sm:w-[68px]"
          >
            0
          </button>

          {/* Bottom Right: Backspace */}
          <button
            type="button"
            disabled={busy || digits.length === 0}
            onClick={handleBackspace}
            aria-label="Sil"
            className="flex h-[64px] w-[64px] select-none items-center justify-center rounded-full text-stone-600 transition-transform duration-100 hover:bg-white/40 active:scale-90 disabled:opacity-35 dark:text-stone-300 dark:hover:bg-white/10 sm:h-[68px] sm:w-[68px]"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Bottom Whisper Signature */}
      <footer
        className={`relative z-10 space-y-0.5 text-center transition-opacity duration-500 ${
          peekPhotos ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <p className="font-display text-sm italic text-stone-600/90 dark:text-stone-300/90">
          {whisper}
        </p>
        <p className="text-[11px] font-medium tracking-wide text-stone-400 dark:text-stone-500">
          Bizim Küçük Evrenimiz · Taha ♥ Asude
        </p>
      </footer>
    </div>
  );
};
