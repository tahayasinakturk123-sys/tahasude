import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { QUIZ_QUESTION_SUGGESTIONS } from '../lib/constants';
import { formatShortDate } from '../lib/dateUtils';
import { triggerConfetti, triggerFloatingHearts } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import type { CoupleQuiz, CoupleQuizAttempt, CoupleQuizQuestion } from '../types';

type Mode = 'list' | 'create' | 'play';

interface DraftQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
}

function emptyDraftQuestion(): DraftQuestion {
  return { prompt: '', options: ['', '', ''], correctIndex: 0 };
}

function getPartnerBadgeClass(name: string): string {
  return name.trim().toLocaleLowerCase('tr-TR') === 'asude'
    ? 'bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200'
    : 'bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200';
}

function getResultTier(score: number, total: number): { label: string; emoji: string } {
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  if (pct === 100) return { label: 'Ruh İkizim 💍', emoji: '💍' };
  if (pct >= 80) return { label: 'Beni Çok İyi Tanıyorsun 💕', emoji: '💕' };
  if (pct >= 60) return { label: 'Çok İyisin ✨', emoji: '✨' };
  return { label: 'Biraz Daha Kahve İçmeliyiz ☕', emoji: '☕' };
}

export const CoupleQuizTab: React.FC = () => {
  const {
    couple,
    user,
    members,
    mode: appMode,
    dataVersion,
    bumpDataVersion,
    getMemberName,
    showToast,
    requestConfirm,
  } = useUniverse();

  const [quizzes, setQuizzes] = useState<CoupleQuiz[]>([]);
  const [attempts, setAttempts] = useState<CoupleQuizAttempt[]>([]);
  const [view, setView] = useState<Mode>('list');
  const [expandedQuizId, setExpandedQuizId] = useState<string | null>(null);

  // Create state
  const [draftTitle, setDraftTitle] = useState('');
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestion[]>([
    emptyDraftQuestion(),
    emptyDraftQuestion(),
    emptyDraftQuestion(),
  ]);
  const [savingQuiz, setSavingQuiz] = useState(false);

  // Play state
  const [activeQuiz, setActiveQuiz] = useState<CoupleQuiz | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [finishedAttempt, setFinishedAttempt] = useState<{
    quiz: CoupleQuiz;
    answers: number[];
    score: number;
    total: number;
  } | null>(null);
  const advanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!couple) return;
    let cancelled = false;
    Promise.all([
      dataService.listQuizzes(couple.id),
      dataService.listQuizAttempts(couple.id),
    ])
      .then(([qz, at]) => {
        if (cancelled) return;
        setQuizzes(qz);
        setAttempts(at);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [couple, dataVersion]);

  const scoreboard = useMemo(() => {
    const baseNames = members.length
      ? members.map((m) => ({ id: m.user_id, name: m.display_name }))
      : [
          { id: 'taha', name: 'Taha' },
          { id: 'asude', name: 'Asude' },
        ];
    return baseNames.map((player) => {
      const mine = attempts.filter(
        (a) =>
          a.player_id === player.id ||
          getMemberName(a.player_id, a.player_name).toLocaleLowerCase('tr-TR') ===
            player.name.toLocaleLowerCase('tr-TR'),
      );
      const totalQ = mine.reduce((sum, a) => sum + a.total, 0);
      const totalCorrect = mine.reduce((sum, a) => sum + a.score, 0);
      const avgPct = totalQ > 0 ? Math.round((totalCorrect / totalQ) * 100) : 0;
      return {
        ...player,
        count: mine.length,
        avgPct,
      };
    });
  }, [attempts, members, getMemberName]);

  const startCreate = () => {
    setDraftTitle(`${user?.display_name || 'Ben'} Hakkında Mini Test`);
    setDraftQuestions([emptyDraftQuestion(), emptyDraftQuestion(), emptyDraftQuestion()]);
    setView('create');
  };

  const applySuggestion = (prompt: string) => {
    setDraftQuestions((prev) => {
      const emptyIdx = prev.findIndex((q) => !q.prompt.trim());
      if (emptyIdx !== -1) {
        return prev.map((q, i) => (i === emptyIdx ? { ...q, prompt } : q));
      }
      if (prev.length >= 8) return prev;
      return [...prev, { prompt, options: ['', '', ''], correctIndex: 0 }];
    });
  };

  const updateQuestion = (index: number, updater: (q: DraftQuestion) => DraftQuestion) => {
    setDraftQuestions((prev) => prev.map((q, i) => (i === index ? updater(q) : q)));
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || savingQuiz) return;

    const cleanQuestions: CoupleQuizQuestion[] = [];
    for (const q of draftQuestions) {
      const prompt = q.prompt.trim();
      if (!prompt) continue;
      const nonEmptyPairs = q.options
        .map((opt, origIdx) => ({ text: opt.trim(), origIdx }))
        .filter((p) => p.text.length > 0);
      if (nonEmptyPairs.length < 2) {
        showToast(`"${prompt}" sorusu için en az 2 şık yazmalısın.`, 'error');
        return;
      }
      const mappedCorrect = nonEmptyPairs.findIndex((p) => p.origIdx === q.correctIndex);
      cleanQuestions.push({
        prompt,
        options: nonEmptyPairs.map((p) => p.text),
        correctIndex: mappedCorrect >= 0 ? mappedCorrect : 0,
      });
    }

    if (cleanQuestions.length === 0) {
      showToast('En az 1 soru ve 2 şık eklemelisin.', 'error');
      return;
    }

    setSavingQuiz(true);
    try {
      const saved = await dataService.createQuiz({
        couple_id: couple.id,
        title: draftTitle.trim() || `${user?.display_name || 'Ben'} Hakkında Mini Test`,
        questions: cleanQuestions,
      });
      setQuizzes((prev) => [saved, ...prev]);
      bumpDataVersion();
      triggerFloatingHearts();
      showToast('Testin hazırlandı! Sevgilin çözebilir 🎯', 'romantic');
      if (appMode === 'supabase') {
        void sendPartnerPush(couple.id, {
          title: `${user?.display_name || 'Sevgilin'} yeni bir test hazırladı 🎯`,
          body: `"${saved.title}" (${cleanQuestions.length} soru)`,
          tag: 'tahasude-quiz',
        });
      }
      setView('list');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Test kaydedilemedi.', 'error');
    } finally {
      setSavingQuiz(false);
    }
  };

  const startPlay = (quiz: CoupleQuiz) => {
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    setActiveQuiz(quiz);
    setQIndex(0);
    setPickedOption(null);
    setSelectedAnswers([]);
    setFinishedAttempt(null);
    setView('play');
  };

  const finishQuiz = async (quiz: CoupleQuiz, answers: number[]) => {
    const score = quiz.questions.reduce(
      (sum, q, i) => sum + (answers[i] === q.correctIndex ? 1 : 0),
      0,
    );
    const total = quiz.questions.length;
    setFinishedAttempt({ quiz, answers, score, total });
    triggerConfetti(2400);
    triggerFloatingHearts();

    if (!couple) return;
    try {
      const saved = await dataService.saveQuizAttempt({
        couple_id: couple.id,
        quiz_id: quiz.id,
        selected_answers: answers,
        score,
        total,
      });
      setAttempts((prev) => [saved, ...prev]);
      bumpDataVersion();
      if (appMode === 'supabase' && quiz.author_id !== user?.id) {
        void sendPartnerPush(couple.id, {
          title: `${user?.display_name || 'Sevgilin'} testini çözdü 🎯`,
          body: `"${quiz.title}" — ${score}/${total} doğru!`,
          tag: 'tahasude-quiz',
        });
      }
    } catch {
      showToast('Sonuç buluta kaydedilemedi.', 'error');
    }
  };

  const handlePickOption = (optIdx: number) => {
    if (!activeQuiz || pickedOption !== null || finishedAttempt) return;
    setPickedOption(optIdx);
    const nextAnswers = [...selectedAnswers, optIdx];
    setSelectedAnswers(nextAnswers);

    advanceTimerRef.current = window.setTimeout(() => {
      if (qIndex + 1 < activeQuiz.questions.length) {
        setQIndex((i) => i + 1);
        setPickedOption(null);
      } else {
        void finishQuiz(activeQuiz, nextAnswers);
      }
    }, 700);
  };

  const handleDeleteQuiz = (quiz: CoupleQuiz) => {
    requestConfirm({
      title: 'Testi Sil',
      message: `"${quiz.title}" testi ve tüm skorları silinecek.`,
      confirmLabel: 'Sil',
      danger: true,
      onConfirm: async () => {
        await dataService.deleteQuiz(quiz.id);
        setQuizzes((prev) => prev.filter((q) => q.id !== quiz.id));
        setAttempts((prev) => prev.filter((a) => a.quiz_id !== quiz.id));
        bumpDataVersion();
        showToast('Test silindi.', 'info');
      },
    });
  };

  // --- CREATE VIEW ---
  if (view === 'create') {
    return (
      <form onSubmit={handleCreateQuiz} className="space-y-4">
        <div className="glass-card space-y-3 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
              Yeni Test Hazırla
            </h2>
            <button
              type="button"
              onClick={() => setView('list')}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Geri
            </button>
          </div>

          <input
            required
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="Test başlığı (örn. Taha Hakkında Mini Test)"
            className="glass-input text-base sm:text-sm"
          />

          <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
            {QUIZ_QUESTION_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => applySuggestion(s)}
                className="shrink-0 whitespace-nowrap rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-stone-600 transition hover:bg-blush-100 dark:bg-white/10 dark:text-stone-300"
              >
                + {s}
              </button>
            ))}
          </div>
        </div>

        {draftQuestions.map((q, qIdx) => (
          <div key={qIdx} className="glass-card space-y-3 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
                Soru {qIdx + 1}
              </span>
              {draftQuestions.length > 1 && (
                <button
                  type="button"
                  onClick={() => setDraftQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                  className="rounded-lg p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                  aria-label="Soruyu kaldır"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            <input
              value={q.prompt}
              onChange={(e) => updateQuestion(qIdx, (cur) => ({ ...cur, prompt: e.target.value }))}
              placeholder="Sorunu yaz (örn. En sevdiğim kahve hangisi?)"
              className="glass-input text-base sm:text-sm"
            />

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                Doğru cevabın yanındaki daireye dokun:
              </p>
              {q.options.map((opt, optIdx) => {
                const isCorrect = q.correctIndex === optIdx;
                return (
                  <div key={optIdx} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateQuestion(qIdx, (cur) => ({ ...cur, correctIndex: optIdx }))}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition ${
                        isCorrect
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-stone-300 text-stone-300 hover:border-emerald-400 dark:border-white/20'
                      }`}
                      title="Doğru cevap olarak işaretle"
                      aria-label={`${optIdx + 1}. şıkkı doğru yap`}
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <input
                      value={opt}
                      onChange={(e) =>
                        updateQuestion(qIdx, (cur) => ({
                          ...cur,
                          options: cur.options.map((v, i) => (i === optIdx ? e.target.value : v)),
                        }))
                      }
                      placeholder={`${optIdx + 1}. şık`}
                      className="glass-input flex-1 py-2 text-base sm:text-sm"
                    />
                  </div>
                );
              })}
              {q.options.length < 4 && (
                <button
                  type="button"
                  onClick={() =>
                    updateQuestion(qIdx, (cur) => ({ ...cur, options: [...cur.options, ''] }))
                  }
                  className="text-xs font-semibold text-lavender-500 hover:underline dark:text-lavender-300"
                >
                  + 4. şık ekle
                </button>
              )}
            </div>
          </div>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {draftQuestions.length < 8 && (
            <button
              type="button"
              onClick={() => setDraftQuestions((prev) => [...prev, emptyDraftQuestion()])}
              className="btn-secondary text-xs"
            >
              <Plus className="h-4 w-4" />
              Soru Ekle ({draftQuestions.length}/8)
            </button>
          )}
          <button type="submit" disabled={savingQuiz} className="btn-primary ml-auto text-xs sm:text-sm">
            {savingQuiz ? 'Kaydediliyor...' : 'Testi Kaydet & Paylaş'}
          </button>
        </div>
      </form>
    );
  }

  // --- PLAY VIEW ---
  if (view === 'play' && activeQuiz) {
    if (finishedAttempt) {
      const pct = finishedAttempt.total > 0 ? Math.round((finishedAttempt.score / finishedAttempt.total) * 100) : 0;
      const tier = getResultTier(finishedAttempt.score, finishedAttempt.total);
      return (
        <div className="animate-tab-enter space-y-4">
          <div className="glass-card p-6 text-center sm:p-8">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-blush-200 to-lavender-200 text-3xl dark:from-blush-500/25 dark:to-lavender-500/25">
              {tier.emoji}
            </div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300">
              {finishedAttempt.quiz.title}
            </p>
            <h2 className="mt-1 font-display text-4xl font-bold text-stone-900 dark:text-white">
              {finishedAttempt.score} / {finishedAttempt.total} · %{pct}
            </h2>
            <p className="mt-1 text-base font-semibold text-lavender-500 dark:text-lavender-300">
              {tier.label}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => startPlay(finishedAttempt.quiz)} className="btn-secondary text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                Tekrar Çöz
              </button>
              <button type="button" onClick={() => setView('list')} className="btn-primary text-xs">
                Testlere Dön
              </button>
            </div>
          </div>

          <div className="glass-card space-y-2.5 p-4 sm:p-6">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">Cevap Özeti</h3>
            {finishedAttempt.quiz.questions.map((q, i) => {
              const userPick = finishedAttempt.answers[i];
              const correct = userPick === q.correctIndex;
              return (
                <div
                  key={i}
                  className={`rounded-2xl p-3.5 text-xs ${
                    correct
                      ? 'bg-emerald-50/85 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100'
                      : 'bg-rose-50/85 text-rose-900 dark:bg-rose-500/15 dark:text-rose-100'
                  }`}
                >
                  <div className="flex items-start gap-2 font-semibold">
                    {correct ? (
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-300" />
                    ) : (
                      <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-300" />
                    )}
                    <span>{q.prompt}</span>
                  </div>
                  <p className="mt-1 pl-5 opacity-85">
                    Senin seçimin: <strong>{q.options[userPick] ?? '—'}</strong>
                    {!correct && (
                      <>
                        {' · '}Doğru: <strong>{q.options[q.correctIndex]}</strong>
                      </>
                    )}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    const currentQ = activeQuiz.questions[qIndex];
    const progressPct = Math.round(((qIndex + (pickedOption !== null ? 1 : 0)) / activeQuiz.questions.length) * 100);

    return (
      <div className="glass-card p-5 sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
            Soru {qIndex + 1} / {activeQuiz.questions.length}
          </span>
          <button
            type="button"
            onClick={() => setView('list')}
            className="btn-ghost text-xs"
          >
            Çık
          </button>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-200/70 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blush-400 to-lavender-500 transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${Math.max(0.06, progressPct / 100)})` }}
          />
        </div>

        <div key={qIndex} className="animate-tab-enter mt-6">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            {activeQuiz.title}
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-3xl">
            {currentQ.prompt}
          </h2>

          <div className="mt-5 space-y-2.5">
            {currentQ.options.map((opt, optIdx) => {
              const isPicked = pickedOption === optIdx;
              const isCorrect = optIdx === currentQ.correctIndex;
              let btnStyle =
                'border-stone-200/80 bg-white/85 text-stone-800 hover:border-blush-300 hover:bg-blush-50/70 dark:border-white/10 dark:bg-white/5 dark:text-stone-100 dark:hover:bg-white/10';
              if (pickedOption !== null) {
                if (isCorrect) {
                  btnStyle =
                    'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100';
                } else if (isPicked && !isCorrect) {
                  btnStyle =
                    'border-rose-400 bg-rose-50 text-rose-800 dark:bg-rose-500/20 dark:text-rose-100';
                } else {
                  btnStyle =
                    'border-stone-200/50 bg-white/45 text-stone-400 dark:border-white/5 dark:bg-white/5 dark:text-stone-500';
                }
              }

              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={pickedOption !== null}
                  onClick={() => handlePickOption(optIdx)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm font-semibold transition-transform active:scale-[0.98] ${btnStyle}`}
                >
                  <span>{opt}</span>
                  {pickedOption !== null && isCorrect && (
                    <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                  )}
                  {pickedOption !== null && isPicked && !isCorrect && (
                    <X className="h-4 w-4 shrink-0 text-rose-500" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --- LIST VIEW ---
  return (
    <div className="space-y-4">
      <div className="glass-card space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
              Beni Ne Kadar Tanıyorsun?
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Birbirinize tatlı mini testler hazırlayın, skorlarınızı toplayın 🎯
            </p>
          </div>
          <button type="button" onClick={startCreate} className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Yeni Test Hazırla
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {scoreboard.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl bg-gradient-to-br from-blush-50/75 to-lavender-50/75 p-3.5 dark:from-white/5 dark:to-white/10"
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`pill-badge ${getPartnerBadgeClass(s.name)}`}>{s.name}</span>
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
              </div>
              <div className="mt-2 font-display text-2xl font-bold text-stone-900 dark:text-white">
                {s.count > 0 ? `%${s.avgPct}` : '—'}
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {s.count > 0 ? `${s.count} test çözüldü` : 'Henüz test çözülmedi'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {quizzes.length > 0 ? (
        <div className="space-y-3">
          {quizzes.map((quiz) => {
            const authorLabel = getMemberName(quiz.author_id, quiz.author_name);
            const isMine = quiz.author_id === user?.id;
            const quizAttempts = attempts.filter((a) => a.quiz_id === quiz.id);
            const latestAttempt = quizAttempts[0] || null;
            const isExpanded = expandedQuizId === quiz.id;

            return (
              <div key={quiz.id} className="glass-card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`pill-badge ${getPartnerBadgeClass(authorLabel)}`}>
                        Hazırlayan: {authorLabel}
                      </span>
                      <span className="pill-badge bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300">
                        {quiz.questions.length} soru
                      </span>
                      <span className="text-[11px] text-stone-400">
                        {formatShortDate(quiz.created_at)}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
                      {quiz.title}
                    </h3>
                  </div>

                  {isMine && (
                    <button
                      type="button"
                      onClick={() => handleDeleteQuiz(quiz)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                      title="Testi sil"
                      aria-label="Testi sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-stone-500 dark:text-stone-400">
                    {latestAttempt ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-300">
                        <Trophy className="h-3.5 w-3.5" />
                        {getMemberName(latestAttempt.player_id, latestAttempt.player_name)}:{' '}
                        <strong>
                          {latestAttempt.score}/{latestAttempt.total}
                        </strong>{' '}
                        (%{latestAttempt.total > 0 ? Math.round((latestAttempt.score / latestAttempt.total) * 100) : 0})
                      </span>
                    ) : (
                      <span>Henüz çözülmedi 💌</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {latestAttempt && (
                      <button
                        type="button"
                        onClick={() => setExpandedQuizId(isExpanded ? null : quiz.id)}
                        className="btn-ghost px-2.5 py-1.5 text-xs"
                      >
                        {isExpanded ? 'Gizle' : 'Cevaplar'}
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startPlay(quiz)}
                      className="btn-primary px-4 py-2 text-xs"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {latestAttempt ? 'Tekrar Çöz' : isMine ? 'Kendin Dene' : 'Testi Çöz'}
                    </button>
                  </div>
                </div>

                {isExpanded && latestAttempt && (
                  <div className="animate-tab-enter mt-3 space-y-1.5 border-t border-stone-200/60 pt-3 dark:border-white/10">
                    {quiz.questions.map((q, i) => {
                      const picked = latestAttempt.selected_answers[i];
                      const ok = picked === q.correctIndex;
                      return (
                        <div key={i} className="flex items-start gap-2 text-xs text-stone-600 dark:text-stone-300">
                          {ok ? (
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          ) : (
                            <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                          )}
                          <div>
                            <span className="font-semibold text-stone-800 dark:text-stone-100">{q.prompt}</span>{' '}
                            <span>
                              → {q.options[picked] ?? '—'}
                              {!ok ? ` (Doğru: ${q.options[q.correctIndex]})` : ''}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-card p-10 text-center">
          <Trophy className="mx-auto h-9 w-9 text-amber-300" />
          <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
            Henüz hazırlanmış bir çift testi yok. İlk testi hazırlayıp sevgiline sürpriz yapabilirsin!
          </p>
          <button type="button" onClick={startCreate} className="btn-primary mt-4 text-xs">
            <Plus className="h-4 w-4" />
            İlk Testi Hazırla
          </button>
        </div>
      )}
    </div>
  );
};
