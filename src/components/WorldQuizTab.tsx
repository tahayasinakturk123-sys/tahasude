import React, { useMemo, useState } from 'react';
import { Check, Globe, RotateCcw, X } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import {
  getFlagImageUrl,
  WORLD_COUNTRIES,
  WORLD_CULTURE_CLUES,
  WORLD_LANDMARKS,
} from '../lib/extraGamesData';
import { triggerConfetti, triggerSparkleBurst } from '../lib/confetti';

type QuizMode = 'mixed' | 'flag' | 'capital' | 'landmark' | 'culture';
type Difficulty = 'easy' | 'medium' | 'hard';

interface GeoQuestion {
  id: string;
  kind: 'flag' | 'capital' | 'landmark' | 'culture';
  prompt: string;
  badge: string;
  flagCode?: string;
  emoji?: string;
  subHint?: string;
  answer: string;
  explanation: string;
  options: string[];
}

const TOTAL_ROUNDS = 10;

const MODE_OPTIONS: Array<{ id: QuizMode; label: string }> = [
  { id: 'mixed', label: 'Karışık 🌍' },
  { id: 'flag', label: 'Bayraklar 🏳️' },
  { id: 'capital', label: 'Başkentler 🏛️' },
  { id: 'landmark', label: 'Simgeler 🗼' },
  { id: 'culture', label: 'Kültür & Mutfak 🍜' },
];

const DIFF_OPTIONS: Array<{ id: Difficulty; label: string }> = [
  { id: 'easy', label: 'Kolay 🌸' },
  { id: 'medium', label: 'Orta ✈️' },
  { id: 'hard', label: 'Zor 🔥' },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateRound(mode: QuizMode, diff: Difficulty): GeoQuestion[] {
  const pool =
    diff === 'easy'
      ? WORLD_COUNTRIES.filter((c) => c.tier === 'easy')
      : diff === 'medium'
        ? WORLD_COUNTRIES.filter((c) => c.tier === 'easy' || c.tier === 'medium')
        : WORLD_COUNTRIES;

  const countryNames = WORLD_COUNTRIES.map((c) => c.name);
  const questions: GeoQuestion[] = [];

  const makeFlagQ = (): GeoQuestion => {
    const target = pool[Math.floor(Math.random() * pool.length)];
    const distractors = shuffle(pool.filter((c) => c.code !== target.code)).slice(0, 3);
    return {
      id: `flag-${target.code}-${Math.random()}`,
      kind: 'flag',
      badge: 'Bayrak',
      prompt: 'Bu bayrak hangi ülkeye ait?',
      flagCode: target.code,
      emoji: target.emoji,
      answer: target.name,
      explanation: `${target.emoji} ${target.name} · Başkent: ${target.capital} (${target.continent})`,
      options: shuffle([target.name, ...distractors.map((d) => d.name)]),
    };
  };

  const makeCapitalQ = (): GeoQuestion => {
    const target = pool[Math.floor(Math.random() * pool.length)];
    const distractors = shuffle(pool.filter((c) => c.code !== target.code)).slice(0, 3);
    return {
      id: `cap-${target.code}-${Math.random()}`,
      kind: 'capital',
      badge: 'Başkent',
      prompt: `${target.emoji} ${target.name} ülkesinin başkenti neresidir?`,
      answer: target.capital,
      explanation: `${target.name} başkenti ${target.capital} şehridir.`,
      options: shuffle([target.capital, ...distractors.map((d) => d.capital)]),
    };
  };

  const makeLandmarkQ = (): GeoQuestion => {
    const target = WORLD_LANDMARKS[Math.floor(Math.random() * WORLD_LANDMARKS.length)];
    const distractors = shuffle(countryNames.filter((n) => n !== target.country)).slice(0, 3);
    return {
      id: `lm-${target.id}-${Math.random()}`,
      kind: 'landmark',
      badge: 'Dünya Simgesi',
      prompt: `${target.name} hangi ülkededir?`,
      emoji: target.emoji,
      subHint: target.hint,
      answer: target.country,
      explanation: `${target.name}, ${target.city} (${target.country}) şehrindedir.`,
      options: shuffle([target.country, ...distractors]),
    };
  };

  const makeCultureQ = (): GeoQuestion => {
    const target = WORLD_CULTURE_CLUES[Math.floor(Math.random() * WORLD_CULTURE_CLUES.length)];
    const distractors = shuffle(countryNames.filter((n) => n !== target.country)).slice(0, 3);
    return {
      id: `cul-${target.id}-${Math.random()}`,
      kind: 'culture',
      badge: 'Kültür & Mutfak',
      prompt: target.clue,
      emoji: target.emoji,
      answer: target.country,
      explanation: `Doğru cevap: ${target.country} ${target.emoji}`,
      options: shuffle([target.country, ...distractors]),
    };
  };

  const usedAnswers = new Set<string>();
  let guard = 0;
  while (questions.length < TOTAL_ROUNDS && guard < 80) {
    guard += 1;
    const chosenKind: GeoQuestion['kind'] =
      mode === 'mixed'
        ? (['flag', 'capital', 'landmark', 'culture'] as const)[questions.length % 4]
        : mode;
    const q =
      chosenKind === 'flag'
        ? makeFlagQ()
        : chosenKind === 'capital'
          ? makeCapitalQ()
          : chosenKind === 'landmark'
            ? makeLandmarkQ()
            : makeCultureQ();
    if (usedAnswers.has(`${q.kind}::${q.answer}`)) continue;
    usedAnswers.add(`${q.kind}::${q.answer}`);
    questions.push(q);
  }
  return questions;
}

export const WorldQuizTab: React.FC = () => {
  const { user } = useUniverse();

  const [mode, setMode] = useState<QuizMode>('mixed');
  const [diff, setDiff] = useState<Difficulty>('easy');
  const [turn, setTurn] = useState<'Taha' | 'Asude'>(() =>
    user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Asude' : 'Taha',
  );
  const [scores, setScores] = useState({ Taha: 0, Asude: 0 });
  const [streak, setStreak] = useState(0);
  const [roundSeed, setRoundSeed] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [roundCorrect, setRoundCorrect] = useState(0);
  const [roundDone, setRoundDone] = useState(false);
  const [flagImgFailed, setFlagImgFailed] = useState(false);

  const questions = useMemo(() => generateRound(mode, diff), [mode, diff, roundSeed]);
  const currentQ = questions[qIndex];

  const restartRound = (nextMode = mode, nextDiff = diff) => {
    setMode(nextMode);
    setDiff(nextDiff);
    setQIndex(0);
    setPicked(null);
    setRoundCorrect(0);
    setRoundDone(false);
    setFlagImgFailed(false);
    setRoundSeed((s) => s + 1);
  };

  const handlePick = (opt: string, e: React.MouseEvent<HTMLButtonElement>) => {
    if (!currentQ || picked !== null) return;
    setPicked(opt);
    if (opt === currentQ.answer) {
      triggerSparkleBurst(e.clientX, e.clientY);
      setScores((prev) => ({ ...prev, [turn]: prev[turn] + 1 }));
      setStreak((s) => s + 1);
      setRoundCorrect((c) => c + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (qIndex + 1 >= questions.length) {
      setRoundDone(true);
      triggerConfetti(2200);
      return;
    }
    setQIndex((i) => i + 1);
    setPicked(null);
    setFlagImgFailed(false);
    setTurn((t) => (t === 'Taha' ? 'Asude' : 'Taha'));
  };

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
              <Globe className="h-5 w-5 text-blush-500 dark:text-blush-300" />
              Dünya Gezgini 🌍
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {WORLD_COUNTRIES.length} ülke · {WORLD_LANDMARKS.length} simge · {WORLD_CULTURE_CLUES.length} kültür sorusu!
            </p>
          </div>
          {streak > 1 && (
            <span className="pill-badge bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
              🔥 {streak} seri
            </span>
          )}
        </div>

        {/* Turn Score Strip */}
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
                <div className="font-display text-xl font-bold text-stone-900 dark:text-white">
                  {scores[player]} puan
                </div>
              </button>
            );
          })}
        </div>

        {/* Mode Pills */}
        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {MODE_OPTIONS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => restartRound(m.id, diff)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                mode === m.id
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-white/80 text-stone-600 hover:bg-white dark:bg-white/5 dark:text-stone-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Difficulty Pills */}
        <div className="flex flex-wrap gap-1.5">
          {DIFF_OPTIONS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => restartRound(mode, d.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                diff === d.id
                  ? 'bg-stone-800 text-white dark:bg-white dark:text-stone-900'
                  : 'bg-white/70 text-stone-600 dark:bg-white/10 dark:text-stone-300'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Question Card */}
      <div className="glass-card p-5 sm:p-7">
        {roundDone ? (
          <div className="animate-tab-enter space-y-4 py-6 text-center">
            <div className="text-5xl">✈️🎉</div>
            <h3 className="font-display text-3xl font-bold text-stone-900 dark:text-white">
              Dünya Turu Bitti!
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              Bu turda <strong>{roundCorrect} / {questions.length}</strong> doğru cevap!
            </p>
            <button type="button" onClick={() => restartRound()} className="btn-primary text-xs">
              <RotateCcw className="h-4 w-4" />
              Yeni Tur Başlat
            </button>
          </div>
        ) : currentQ ? (
          <div key={currentQ.id} className="animate-tab-enter space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
                {currentQ.badge}
              </span>
              <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
                Soru {qIndex + 1} / {questions.length}
              </span>
            </div>

            <div className="flex flex-col items-center gap-3 text-center">
              {currentQ.flagCode && !flagImgFailed ? (
                <img
                  src={getFlagImageUrl(currentQ.flagCode)}
                  alt="Ülke bayrağı"
                  onError={() => setFlagImgFailed(true)}
                  className="h-28 w-44 rounded-2xl object-cover shadow-md ring-1 ring-stone-200/80 dark:ring-white/15"
                />
              ) : currentQ.emoji ? (
                <div className="text-6xl leading-none" aria-hidden="true">
                  {currentQ.emoji}
                </div>
              ) : null}

              <h3 className="font-display text-2xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-3xl">
                {currentQ.prompt}
              </h3>

              {currentQ.subHint && (
                <p className="text-xs italic text-stone-500 dark:text-stone-400">
                  İpucu: {currentQ.subHint}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {currentQ.options.map((opt) => {
                const isCorrect = opt === currentQ.answer;
                const isPicked = picked === opt;
                let style =
                  'border-stone-200/80 bg-white/85 text-stone-800 hover:border-blush-300 dark:border-white/10 dark:bg-white/5 dark:text-stone-100';
                if (picked !== null) {
                  if (isCorrect) {
                    style =
                      'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100';
                  } else if (isPicked) {
                    style =
                      'border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-500/20 dark:text-rose-100';
                  } else {
                    style =
                      'border-stone-200/50 bg-white/45 text-stone-400 dark:border-white/5 dark:bg-white/5 dark:text-stone-500';
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={picked !== null}
                    onClick={(e) => handlePick(opt, e)}
                    className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3.5 text-left text-sm font-semibold transition-transform active:scale-[0.98] ${style}`}
                  >
                    <span>{opt}</span>
                    {picked !== null && isCorrect && (
                      <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                    )}
                    {picked !== null && isPicked && !isCorrect && (
                      <X className="h-4 w-4 shrink-0 text-rose-500" />
                    )}
                  </button>
                );
              })}
            </div>

            {picked !== null && (
              <div className="space-y-3 text-center">
                <p className="rounded-2xl bg-white/75 px-4 py-2 text-xs font-medium text-stone-600 dark:bg-white/5 dark:text-stone-300">
                  {currentQ.explanation}
                </p>
                <button type="button" onClick={handleNext} className="btn-primary px-6 py-2.5 text-xs sm:text-sm">
                  {qIndex + 1 >= questions.length ? 'Turu Bitir 🎉' : 'Sonraki Soru →'}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
