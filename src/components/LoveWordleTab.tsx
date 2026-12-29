import React, { useEffect, useMemo, useState } from 'react';
import { Delete, Grid3X3, RotateCcw, Send } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { WORDLE_CATEGORIES, WORDLE_WORDS, type WordleCategory } from '../lib/extraGamesData';
import { getTodayIso } from '../lib/dateUtils';
import { triggerConfetti, triggerFloatingHearts } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import type { QuestionAnswer } from '../types';

interface LoveWordleTabProps {
  answers: QuestionAnswer[];
  onAnswerSaved: (saved: QuestionAnswer, wasEdit: boolean) => void;
}

type WordleMode = 'daily' | 'custom' | 'unlimited';
type TileState = 'correct' | 'present' | 'absent';

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', 'BACK'],
];

const VALID_TR_LETTERS = /^[A-ZÇĞİÖŞÜ]$/;

function toTrUpper(s: string): string {
  return s.toLocaleUpperCase('tr-TR');
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function evaluateGuess(guess: string, target: string): TileState[] {
  const result: TileState[] = ['absent', 'absent', 'absent', 'absent', 'absent'];
  const targetChars = [...target];
  const guessChars = [...guess];
  const counts = new Map<string, number>();

  for (let i = 0; i < 5; i++) {
    if (guessChars[i] === targetChars[i]) {
      result[i] = 'correct';
    } else {
      counts.set(targetChars[i], (counts.get(targetChars[i]) || 0) + 1);
    }
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === 'correct') continue;
    const ch = guessChars[i];
    const left = counts.get(ch) || 0;
    if (left > 0) {
      result[i] = 'present';
      counts.set(ch, left - 1);
    }
  }
  return result;
}

function buildEmojiGrid(guesses: string[], target: string): string {
  return guesses
    .map((g) =>
      evaluateGuess(g, target)
        .map((s) => (s === 'correct' ? '🟩' : s === 'present' ? '🟨' : '⬜'))
        .join(''),
    )
    .join('\n');
}

function parseWordlePayload(raw: string): {
  kind?: 'challenge' | 'result';
  word?: string;
  hint?: string;
  won?: boolean;
  attempts?: number;
  grid?: string;
} {
  try {
    return JSON.parse(raw) as {
      kind?: 'challenge' | 'result';
      word?: string;
      hint?: string;
      won?: boolean;
      attempts?: number;
      grid?: string;
    };
  } catch {
    return {};
  }
}

export const LoveWordleTab: React.FC<LoveWordleTabProps> = ({ answers, onAnswerSaved }) => {
  const { couple, user, members, mode, showToast } = useUniverse();
  const todayIso = getTodayIso();

  const [gameMode, setGameMode] = useState<WordleMode>('daily');
  const [category, setCategory] = useState<WordleCategory>('all');
  const [unlimitedIdx, setUnlimitedIdx] = useState(() => Math.floor(Math.random() * WORDLE_WORDS.length));
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);

  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [saving, setSaving] = useState(false);

  // Custom word creator state
  const [customWord, setCustomWord] = useState('');
  const [customHint, setCustomHint] = useState('');

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  const wordleAnswers = useMemo(() => answers.filter((a) => a.question_id.startsWith('wordle-')), [answers]);

  // Custom partner challenges (created by either partner)
  const customChallenges = useMemo(() => {
    const grouped = new Map<string, QuestionAnswer[]>();
    for (const a of wordleAnswers) {
      if (!a.question_id.startsWith('wordle-custom-')) continue;
      const list = grouped.get(a.question_id) || [];
      list.push(a);
      grouped.set(a.question_id, list);
    }
    const items: Array<{
      questionId: string;
      creator: QuestionAnswer;
      solver: QuestionAnswer | null;
      word: string;
      hint: string;
    }> = [];
    for (const [qid, list] of grouped.entries()) {
      const creator = list.find((r) => parseWordlePayload(r.answer_text).kind === 'challenge');
      if (!creator) continue;
      const p = parseWordlePayload(creator.answer_text);
      if (!p.word || p.word.length !== 5) continue;
      const solver = list.find((r) => r.author_id !== creator.author_id) || null;
      items.push({ questionId: qid, creator, solver, word: p.word, hint: p.hint || '' });
    }
    return items.sort((a, b) => b.questionId.localeCompare(a.questionId));
  }, [wordleAnswers]);

  const activeChallenge = useMemo(
    () => customChallenges.find((c) => c.questionId === activeChallengeId) || null,
    [customChallenges, activeChallengeId],
  );

  // Daily word
  const dailyWord = useMemo(() => {
    const idx = hashSeed(`wordle::${todayIso}`) % WORDLE_WORDS.length;
    return WORDLE_WORDS[idx].word;
  }, [todayIso]);

  const dailyQId = `wordle-daily-${todayIso}`;
  const dailyRows = useMemo(
    () => wordleAnswers.filter((a) => a.question_id === dailyQId),
    [wordleAnswers, dailyQId],
  );
  const myDailyRow = dailyRows.find((r) => r.author_id === user?.id) || null;
  const partnerDailyRow = dailyRows.find((r) => r.author_id !== user?.id) || null;

  const unlimitedPool = useMemo(
    () =>
      category === 'all'
        ? WORDLE_WORDS
        : WORDLE_WORDS.filter((w) => w.category === category),
    [category],
  );

  const targetWord = useMemo(() => {
    if (gameMode === 'daily') return dailyWord;
    if (gameMode === 'custom' && activeChallenge) return activeChallenge.word;
    const item = unlimitedPool[unlimitedIdx % unlimitedPool.length] || WORDLE_WORDS[0];
    return item.word;
  }, [gameMode, dailyWord, activeChallenge, unlimitedPool, unlimitedIdx]);

  const targetHint = gameMode === 'custom' && activeChallenge ? activeChallenge.hint : '';

  const won = guesses.includes(targetWord);
  const lost = !won && guesses.length >= 6;
  const gameOver = won || lost;

  // Build keyboard letter colors
  const keyStates = useMemo(() => {
    const map = new Map<string, TileState>();
    const rank: Record<TileState, number> = { absent: 0, present: 1, correct: 2 };
    for (const g of guesses) {
      const states = evaluateGuess(g, targetWord);
      const chars = [...g];
      for (let i = 0; i < 5; i++) {
        const prev = map.get(chars[i]);
        if (!prev || rank[states[i]] > rank[prev]) {
          map.set(chars[i], states[i]);
        }
      }
    }
    return map;
  }, [guesses, targetWord]);

  const persistResult = async (finalGuesses: string[], didWin: boolean) => {
    if (!couple || !user) return;
    if (gameMode === 'unlimited') return;
    const qId = gameMode === 'daily' ? dailyQId : activeChallenge?.questionId;
    if (!qId) return;
    if (gameMode === 'daily' && myDailyRow) return;
    if (gameMode === 'custom' && activeChallenge && activeChallenge.creator.author_id === user.id) return;

    const grid = buildEmojiGrid(finalGuesses, targetWord);
    setSaving(true);
    try {
      const saved = await dataService.saveAnswer({
        couple_id: couple.id,
        question_id: qId,
        question_text: gameMode === 'daily' ? `Günün Kelimesi (${todayIso})` : `Özel Wordle (${activeChallenge?.creator.author_name || partnerName})`,
        answer_text: JSON.stringify({
          kind: 'result',
          won: didWin,
          attempts: finalGuesses.length,
          grid,
        }),
      });
      onAnswerSaved(saved, false);
      if (mode === 'supabase') {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} Wordle’ı ${didWin ? `${finalGuesses.length}/6’da çözdü 🎉` : 'denedi 😅'}`,
          body: gameMode === 'daily' ? 'Günün kelimesi tamamlandı!' : 'Özel kelimeni denedi!',
          tag: 'tahasude-wordle',
        });
      }
    } catch {
      // silent
    } finally {
      setSaving(false);
    }
  };

  const handleKey = (key: string) => {
    if (gameOver) return;
    if (key === 'BACK') {
      setCurrentGuess((g) => [...g].slice(0, -1).join(''));
      return;
    }
    if (key === 'ENTER') {
      const chars = [...currentGuess];
      if (chars.length !== 5) {
        showToast('5 harfli bir kelime yazmalısın!', 'info');
        return;
      }
      const nextGuesses = [...guesses, currentGuess];
      setGuesses(nextGuesses);
      setCurrentGuess('');
      if (currentGuess === targetWord) {
        triggerConfetti(2400);
        triggerFloatingHearts();
        showToast(`Harikasın! ${nextGuesses.length}/6 denemede bildin! 🎉`, 'romantic');
        void persistResult(nextGuesses, true);
      } else if (nextGuesses.length >= 6) {
        showToast(`Kelime "${targetWord}" idi! Bir sonraki turda 💕`, 'info');
        void persistResult(nextGuesses, false);
      }
      return;
    }
    const upper = toTrUpper(key);
    if (VALID_TR_LETTERS.test(upper) && [...currentGuess].length < 5) {
      setCurrentGuess((g) => g + upper);
    }
  };

  // Physical keyboard support (when not focused inside an input/textarea)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleKey('ENTER');
      } else if (e.key === 'Backspace') {
        handleKey('BACK');
      } else if (e.key.length === 1) {
        const up = toTrUpper(e.key);
        if (VALID_TR_LETTERS.test(up)) handleKey(up);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const switchMode = (nextMode: WordleMode) => {
    setGameMode(nextMode);
    setGuesses([]);
    setCurrentGuess('');
    if (nextMode !== 'custom') setActiveChallengeId(null);
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !user || saving) return;
    const cleanWord = toTrUpper(customWord.trim());
    if ([...cleanWord].length !== 5 || ![...cleanWord].every((ch) => VALID_TR_LETTERS.test(ch))) {
      showToast('Tam 5 Türkçe harften oluşan bir kelime yaz!', 'error');
      return;
    }
    setSaving(true);
    try {
      const qId = `wordle-custom-${Date.now()}`;
      const saved = await dataService.saveAnswer({
        couple_id: couple.id,
        question_id: qId,
        question_text: `${user.display_name || 'Sevgilin'}’den Gizli Kelime 💌`,
        answer_text: JSON.stringify({
          kind: 'challenge',
          word: cleanWord,
          hint: customHint.trim().slice(0, 80),
        }),
      });
      onAnswerSaved(saved, false);
      setCustomWord('');
      setCustomHint('');
      triggerFloatingHearts();
      showToast('5 harfli gizli kelimen sevgiline gönderildi! 💌', 'romantic');
      if (mode === 'supabase') {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} sana özel Wordle kurdu 🔤`,
          body: customHint.trim() ? `İpucu: ${customHint.trim()}` : 'Bakalım 6 hakta bilebilecek misin?',
          tag: 'tahasude-wordle',
        });
      }
    } catch {
      showToast('Kelime gönderilemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const pendingForMe = customChallenges.filter(
    (c) => c.creator.author_id !== user?.id && !c.solver,
  );
  const myDailyPayload = myDailyRow ? parseWordlePayload(myDailyRow.answer_text) : null;
  const partnerDailyPayload = partnerDailyRow ? parseWordlePayload(partnerDailyRow.answer_text) : null;

  const showBoard =
    gameMode === 'unlimited' ||
    (gameMode === 'daily' && !myDailyRow) ||
    (gameMode === 'custom' && Boolean(activeChallenge));

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
              <Grid3X3 className="h-5 w-5 text-blush-500 dark:text-blush-300" />
              Aşk Wordle 🔤
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {WORDLE_WORDS.length} Türkçe kelime · 6 hakta 5 harfli gizli kelimeyi bul!
            </p>
          </div>
        </div>

        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {[
            { id: 'daily' as const, label: 'Günün Kelimesi 📅' },
            {
              id: 'custom' as const,
              label: pendingForMe.length ? `Sevgiline Kur 💌 (${pendingForMe.length})` : 'Sevgiline Kur 💌',
            },
            { id: 'unlimited' as const, label: 'Sınırsız 🎲' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => switchMode(m.id)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                gameMode === m.id
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-white/80 text-stone-600 dark:bg-white/5 dark:text-stone-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {gameMode === 'unlimited' && (
          <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
            {WORDLE_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCategory(c.id);
                  setGuesses([]);
                  setCurrentGuess('');
                  setUnlimitedIdx((i) => i + 1 + Math.floor(Math.random() * 10));
                }}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  category === c.id
                    ? 'bg-stone-800 text-white dark:bg-white dark:text-stone-900'
                    : 'bg-white/75 text-stone-600 dark:bg-white/10 dark:text-stone-300'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Daily Already Completed Summary */}
      {gameMode === 'daily' && myDailyRow && myDailyPayload && (
        <div className="glass-card space-y-4 p-5 text-center sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-300">
            Günün Kelimesi Tamamlandı 🎉
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white/80 p-4 dark:bg-night-900/55">
              <div className="text-xs font-bold text-blush-500">
                {user?.display_name}: {myDailyPayload.won ? `${myDailyPayload.attempts}/6` : 'X/6'}
              </div>
              <pre className="mt-2 font-mono text-base leading-snug">{myDailyPayload.grid}</pre>
            </div>
            {partnerDailyPayload ? (
              <div className="rounded-2xl bg-white/80 p-4 dark:bg-night-900/55">
                <div className="text-xs font-bold text-lavender-500">
                  {partnerName}: {partnerDailyPayload.won ? `${partnerDailyPayload.attempts}/6` : 'X/6'}
                </div>
                <pre className="mt-2 font-mono text-base leading-snug">{partnerDailyPayload.grid}</pre>
              </div>
            ) : (
              <div className="flex items-center justify-center rounded-2xl border border-dashed border-stone-200 p-4 text-xs text-stone-500 dark:border-white/10">
                {partnerName} bugünkü kelimeyi henüz çözmedi 💌
              </div>
            )}
          </div>
          <button type="button" onClick={() => switchMode('unlimited')} className="btn-primary text-xs">
            Sınırsız Modda Oyna 🎲
          </button>
        </div>
      )}

      {/* Custom Challenges List & Creator */}
      {gameMode === 'custom' && !activeChallenge && (
        <div className="space-y-4">
          <form onSubmit={handleCreateCustom} className="glass-card space-y-3 p-4 sm:p-5">
            <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-white">
              Sevgiline 5 Harfli Kelime Kur 💌
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[140px_1fr]">
              <input
                type="text"
                required
                maxLength={5}
                value={customWord}
                onChange={(e) => setCustomWord(toTrUpper(e.target.value))}
                placeholder="ASUDE"
                className="glass-input text-center text-base font-bold uppercase tracking-widest sm:text-sm"
              />
              <input
                type="text"
                maxLength={80}
                value={customHint}
                onChange={(e) => setCustomHint(e.target.value)}
                placeholder="İsteğe bağlı küçük ipucu (ör. en sevdiğim isim)"
                className="glass-input text-base sm:text-sm"
              />
            </div>
            <button type="submit" disabled={saving} className="btn-primary px-4 py-2 text-xs">
              <Send className="h-3.5 w-3.5" />
              Gizli Kelimeyi Gönder
            </button>
          </form>

          {customChallenges.length > 0 && (
            <div className="glass-card space-y-2 p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Gönderilen Kelimeler
              </h4>
              {customChallenges.map((c) => {
                const isMine = c.creator.author_id === user?.id;
                const solverData = c.solver ? parseWordlePayload(c.solver.answer_text) : null;
                return (
                  <div
                    key={c.questionId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/75 px-3.5 py-2.5 text-xs dark:bg-white/5"
                  >
                    <div>
                      <span className="font-semibold text-stone-800 dark:text-white">
                        {isMine ? `Senin kelimen: ${c.word}` : `${c.creator.author_name}’den gizli kelime 💌`}
                      </span>
                      {c.hint && <p className="text-[11px] text-stone-500">İpucu: {c.hint}</p>}
                    </div>
                    {solverData ? (
                      <span className="pill-badge bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200">
                        {solverData.won ? `Çözüldü (${solverData.attempts}/6)` : 'Bilemedi (X/6)'}
                      </span>
                    ) : !isMine ? (
                      <button
                        type="button"
                        onClick={() => {
                          setGuesses([]);
                          setCurrentGuess('');
                          setActiveChallengeId(c.questionId);
                        }}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        Çöz 🎯
                      </button>
                    ) : (
                      <span className="text-[11px] text-stone-400">Bekliyor...</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Active Wordle Board + Turkish On-Screen Keyboard */}
      {showBoard && (
        <div className="glass-card space-y-4 px-2.5 py-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
              {gameMode === 'daily'
                ? 'Günün Kelimesi'
                : gameMode === 'custom'
                  ? 'Özel Kelime 💌'
                  : 'Sınırsız Mod'}
            </span>
            {targetHint && (
              <span className="text-[11px] font-medium italic text-stone-500">İpucu: {targetHint}</span>
            )}
            {(gameMode === 'unlimited' || gameOver) && (
              <button
                type="button"
                onClick={() => {
                  setGuesses([]);
                  setCurrentGuess('');
                  if (gameMode === 'custom') setActiveChallengeId(null);
                  else setUnlimitedIdx((i) => i + 1 + Math.floor(Math.random() * 12));
                }}
                className="btn-secondary px-3 py-1 text-[11px]"
              >
                <RotateCcw className="h-3 w-3" />
                {gameMode === 'custom' ? 'Listeye Dön' : 'Yeni Kelime'}
              </button>
            )}
          </div>

          {/* 6 x 5 Grid */}
          <div className="mx-auto grid w-fit grid-rows-6 gap-1.5">
            {Array.from({ length: 6 }).map((_, rowIdx) => {
              const submitted = rowIdx < guesses.length;
              const isCurrent = rowIdx === guesses.length && !gameOver;
              const word = submitted ? guesses[rowIdx] : isCurrent ? currentGuess : '';
              const chars = [...word];
              const states = submitted ? evaluateGuess(word, targetWord) : null;

              return (
                <div key={rowIdx} className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: 5 }).map((__, colIdx) => {
                    const ch = chars[colIdx] || '';
                    const st = states ? states[colIdx] : null;
                    let tileCls =
                      'border-stone-300/80 bg-white/80 text-stone-900 dark:border-white/15 dark:bg-white/5 dark:text-white';
                    if (st === 'correct') tileCls = 'border-emerald-500 bg-emerald-500 text-white';
                    else if (st === 'present') tileCls = 'border-amber-400 bg-amber-400 text-white';
                    else if (st === 'absent') tileCls = 'border-stone-400 bg-stone-500 text-white dark:bg-stone-600';
                    else if (ch) tileCls = 'border-blush-400 bg-white text-stone-900 dark:border-blush-300 dark:bg-night-800 dark:text-white';

                    return (
                      <div
                        key={colIdx}
                        className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 font-display text-2xl font-bold transition-colors sm:h-13 sm:w-13 ${tileCls}`}
                      >
                        {ch}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {gameOver && (
            <div className="animate-tab-enter rounded-2xl bg-gradient-to-r from-blush-50 to-lavender-50 p-3 text-center text-sm font-semibold text-stone-800 dark:from-blush-500/15 dark:to-lavender-500/15 dark:text-white">
              {won ? `🎉 Tebrikler! "${targetWord}" kelimesini ${guesses.length}/6’da bildin!` : `Kelime: "${targetWord}" 💕`}
            </div>
          )}

          {/* Compact Full Turkish On-Screen Keyboard (fits inside 390px cleanly) */}
          <div className="mx-auto w-full max-w-md space-y-1.5 pt-1">
            {KEY_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex justify-center gap-[3px] sm:gap-1">
                {row.map((k) => {
                  const isWide = k === 'ENTER' || k === 'BACK';
                  const st = keyStates.get(k);
                  let kCls =
                    'bg-white/90 text-stone-800 ring-1 ring-stone-200/80 dark:bg-white/10 dark:text-stone-100 dark:ring-white/10';
                  if (st === 'correct') kCls = 'bg-emerald-500 text-white';
                  else if (st === 'present') kCls = 'bg-amber-400 text-white';
                  else if (st === 'absent') kCls = 'bg-stone-400/80 text-white dark:bg-stone-700';

                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleKey(k)}
                      className={`flex h-10 items-center justify-center rounded-lg text-[11px] font-bold transition-transform active:scale-95 sm:h-11 sm:text-xs ${
                        isWide ? 'flex-[1.55] px-1' : 'flex-1'
                      } ${kCls}`}
                      aria-label={k === 'BACK' ? 'Sil' : k === 'ENTER' ? 'Gönder' : k}
                    >
                      {k === 'BACK' ? (
                        <Delete className="h-3.5 w-3.5" />
                      ) : k === 'ENTER' ? (
                        'OK'
                      ) : (
                        k
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
