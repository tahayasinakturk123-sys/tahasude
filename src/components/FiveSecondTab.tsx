import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Play, RefreshCw, Volume2, VolumeX, X } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import {
  FIVE_SECOND_CATEGORIES,
  FIVE_SECOND_PROMPTS,
  type FiveSecondCategory,
} from '../lib/gameQuestions';
import { triggerConfetti, triggerSparkleBurst } from '../lib/confetti';

const TOTAL_MS = 5000;
const RING_RADIUS = 56;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const FiveSecondTab: React.FC = () => {
  const { user } = useUniverse();

  const [turn, setTurn] = useState<'Taha' | 'Asude'>(() =>
    user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Asude' : 'Taha',
  );
  const [category, setCategory] = useState<FiveSecondCategory>('all');
  const [scores, setScores] = useState({ Taha: 0, Asude: 0 });
  const seenRef = useRef<Set<string>>(new Set());
  const [promptId, setPromptId] = useState<string>(() => {
    const first = FIVE_SECOND_PROMPTS[Math.floor(Math.random() * FIVE_SECOND_PROMPTS.length)];
    seenRef.current.add(first.id);
    return first.id;
  });
  const [remainingMs, setRemainingMs] = useState(TOTAL_MS);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const filteredPool = useMemo(
    () =>
      category === 'all'
        ? FIVE_SECOND_PROMPTS
        : FIVE_SECOND_PROMPTS.filter((p) => p.category === category),
    [category],
  );

  const currentPrompt = useMemo(
    () => filteredPool.find((p) => p.id === promptId) || filteredPool[0],
    [filteredPool, promptId],
  );

  const endTimeRef = useRef<number>(0);
  const lastSecRef = useRef<number>(5);
  const intervalRef = useRef<number | null>(null);

  const playBeep = (freq: number, dur = 0.08) => {
    if (!soundOn) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.06;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
      window.setTimeout(() => void ctx.close().catch(() => {}), dur * 1000 + 80);
    } catch {
      // Optional audio
    }
  };

  const stopTimer = () => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setRunning(false);
  };

  useEffect(() => () => stopTimer(), []);

  const startTimer = () => {
    stopTimer();
    setFinished(false);
    setRemainingMs(TOTAL_MS);
    lastSecRef.current = 5;
    endTimeRef.current = performance.now() + TOTAL_MS;
    setRunning(true);
    playBeep(560, 0.07);

    intervalRef.current = window.setInterval(() => {
      const left = Math.max(0, endTimeRef.current - performance.now());
      setRemainingMs(left);
      const sec = Math.ceil(left / 1000);
      if (sec < lastSecRef.current && sec > 0) {
        lastSecRef.current = sec;
        playBeep(480 + (5 - sec) * 60, 0.06);
      }
      if (left <= 0) {
        stopTimer();
        setFinished(true);
        playBeep(260, 0.28);
      }
    }, 80);
  };

  const pickNextFromPool = (pool: typeof FIVE_SECOND_PROMPTS, excludeId?: string) => {
    let unseen = pool.filter((p) => !seenRef.current.has(p.id));
    if (unseen.length === 0) {
      pool.forEach((p) => seenRef.current.delete(p.id));
      unseen = pool.length > 1 && excludeId ? pool.filter((p) => p.id !== excludeId) : pool;
    }
    const chosen = unseen[Math.floor(Math.random() * unseen.length)];
    seenRef.current.add(chosen.id);
    return chosen.id;
  };

  const nextPrompt = () => {
    setPromptId(pickNextFromPool(filteredPool, currentPrompt.id));
    setRemainingMs(TOTAL_MS);
    setFinished(false);
    stopTimer();
  };

  const handleCategoryChange = (nextCat: FiveSecondCategory) => {
    setCategory(nextCat);
    const nextPool =
      nextCat === 'all'
        ? FIVE_SECOND_PROMPTS
        : FIVE_SECOND_PROMPTS.filter((p) => p.category === nextCat);
    setPromptId(pickNextFromPool(nextPool));
    setRemainingMs(TOTAL_MS);
    setFinished(false);
    stopTimer();
  };

  const handleSuccess = (e: React.MouseEvent<HTMLButtonElement>) => {
    stopTimer();
    triggerConfetti(1900);
    triggerSparkleBurst(e.clientX, e.clientY);
    setScores((prev) => ({ ...prev, [turn]: prev[turn] + 1 }));
    setTurn((t) => (t === 'Taha' ? 'Asude' : 'Taha'));
    nextPrompt();
  };

  const handleFail = () => {
    stopTimer();
    setTurn((t) => (t === 'Taha' ? 'Asude' : 'Taha'));
    nextPrompt();
  };

  const ratio = remainingMs / TOTAL_MS;
  const dashOffset = RING_CIRCUMFERENCE * (1 - ratio);
  const ringColor =
    remainingMs <= 1600 ? '#F43F5E' : remainingMs <= 3000 ? '#F59E0B' : '#B09AE9';

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
              5 Saniye Yarışması ⏱️
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {FIVE_SECOND_PROMPTS.length} hızlı soru — süre dolmadan 3 şey say!
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            className="btn-secondary p-2"
            title={soundOn ? 'Sesi kapat' : 'Sesi aç'}
            aria-label={soundOn ? 'Sesi kapat' : 'Sesi aç'}
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>

        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {FIVE_SECOND_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => handleCategoryChange(c.id)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                category === c.id
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-white/80 text-stone-600 hover:bg-white dark:bg-white/5 dark:text-stone-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(['Taha', 'Asude'] as const).map((player) => {
            const active = turn === player;
            return (
              <button
                key={player}
                type="button"
                onClick={() => setTurn(player)}
                className={`rounded-2xl px-3 py-2 text-center transition ${
                  active
                    ? player === 'Asude'
                      ? 'bg-blush-100/95 ring-2 ring-blush-400 dark:bg-blush-500/25'
                      : 'bg-lavender-100/95 ring-2 ring-lavender-400 dark:bg-lavender-500/25'
                    : 'bg-white/70 opacity-75 dark:bg-white/5'
                }`}
              >
                <div className="text-[11px] font-semibold text-stone-600 dark:text-stone-200">
                  {player} {active ? '• Sıra' : ''}
                </div>
                <div className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                  {scores[player]}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="glass-card flex flex-col items-center space-y-5 p-6 text-center sm:p-8">
        <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
          {turn} için 5 saniye başlıyor!
        </span>

        <h3
          key={currentPrompt.id}
          className="animate-tab-enter font-display text-3xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-4xl"
        >
          {currentPrompt.text}
        </h3>

        {/* Circular SVG Timer */}
        <div className="relative flex h-36 w-36 items-center justify-center">
          <svg className="h-36 w-36 -rotate-90" viewBox="0 0 132 132">
            <circle
              cx="66"
              cy="66"
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(168, 162, 158, 0.22)"
              strokeWidth="10"
            />
            <circle
              cx="66"
              cy="66"
              r={RING_RADIUS}
              fill="none"
              stroke={ringColor}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-3xl font-bold tabular-nums text-stone-900 dark:text-white">
              {(remainingMs / 1000).toFixed(1)}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              {finished ? 'Bitti!' : running ? 'Say!' : 'Saniye'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {!running && !finished ? (
            <>
              <button type="button" onClick={startTimer} className="btn-primary px-6 py-3 text-sm">
                <Play className="h-4 w-4 fill-current" />
                Başlat (5 sn)
              </button>
              <button type="button" onClick={nextPrompt} className="btn-secondary px-4 py-3 text-xs">
                <RefreshCw className="h-3.5 w-3.5" />
                Başka Soru
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={handleSuccess} className="btn-primary px-5 py-2.5 text-xs sm:text-sm">
                <Check className="h-4 w-4" />
                Başardı (+1)
              </button>
              <button type="button" onClick={handleFail} className="btn-secondary px-4 py-2.5 text-xs sm:text-sm">
                <X className="h-4 w-4 text-rose-500" />
                Süre Bitti
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
