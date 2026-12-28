import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookHeart,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Lock,
  MailOpen,
  MessageCircleHeart,
  Music,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { COUNTDOWN_CATEGORIES, SPECIAL_QUESTIONS_POOL } from '../lib/constants';
import { addDaysIso, computeCountdown, daysUntilDate, formatShortDate, getTodayIso, parseIsoDate } from '../lib/dateUtils';
import { triggerFloatingHearts, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import { MediaEmbedPlayer } from '../components/MediaEmbedPlayer';
import { CoupleQuizTab } from '../components/CoupleQuizTab';
import type { CountdownItem, FutureLetter, QuestionAnswer, SongItem } from '../types';

type ExtraTab = 'questions' | 'answers' | 'quiz' | 'countdowns' | 'songs' | 'letters';
type ArchiveFilter = 'all' | 'both' | 'taha' | 'asude';

function getDailyQuestionForDate(isoDate: string): { questionId: string; questionText: string; index: number } {
  const epoch = parseIsoDate('2026-01-20').getTime();
  const target = parseIsoDate(isoDate).getTime();
  const diffDays = Math.round((target - epoch) / 86_400_000);
  const len = SPECIAL_QUESTIONS_POOL.length;
  const idx = ((diffDays % len) + len) % len;
  return {
    questionId: `daily-${isoDate}`,
    questionText: SPECIAL_QUESTIONS_POOL[idx],
    index: idx,
  };
}

function getPartnerBadgeClass(name: string): string {
  const lower = name.trim().toLocaleLowerCase('tr-TR');
  if (lower === 'asude') {
    return 'bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200';
  }
  return 'bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200';
}

export const ExtrasPage: React.FC = () => {
  const { couple, members, user, mode, dataVersion, bumpDataVersion, showToast, requestConfirm, getMemberName } = useUniverse();

  const [tab, setTab] = useState<ExtraTab>(() => {
    const saved = sessionStorage.getItem('olu_extras_tab') as ExtraTab | null;
    if (saved && ['questions', 'answers', 'quiz', 'countdowns', 'songs', 'letters'].includes(saved)) {
      sessionStorage.removeItem('olu_extras_tab');
      return saved;
    }
    return 'questions';
  });

  // Questions state
  const todayIso = getTodayIso();
  const [selectedQuestionDate, setSelectedQuestionDate] = useState<string>(todayIso);
  const [customQuestionIdx, setCustomQuestionIdx] = useState<number | null>(null);
  const [answers, setAnswers] = useState<QuestionAnswer[]>([]);
  const [answerDraft, setAnswerDraft] = useState('');
  const [editingAnswerId, setEditingAnswerId] = useState<string | null>(null);
  const [savingAnswer, setSavingAnswer] = useState(false);

  // Answer archive filters
  const [archiveFilter, setArchiveFilter] = useState<ArchiveFilter>('all');
  const [archiveSearch, setArchiveSearch] = useState('');

  // Countdowns state
  const [countdowns, setCountdowns] = useState<CountdownItem[]>([]);
  const [, setTick] = useState(0);
  const [cdTitle, setCdTitle] = useState('');
  const [cdDate, setCdDate] = useState('');
  const [cdCategory, setCdCategory] = useState<CountdownItem['category']>('anniversary');
  const [cdNotes, setCdNotes] = useState('');

  // Songs state
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [songStory, setSongStory] = useState('');
  const [songUrl, setSongUrl] = useState('');

  // Future letters state
  const [letters, setLetters] = useState<FutureLetter[]>([]);
  const [letterTitle, setLetterTitle] = useState('');
  const [letterRecipient, setLetterRecipient] = useState('');
  const [letterUnlockDate, setLetterUnlockDate] = useState('2028-01-01');
  const [letterContent, setLetterContent] = useState('');
  const [openLetter, setOpenLetter] = useState<FutureLetter | null>(null);

  useEffect(() => {
    if (!couple) return;
    let cancelled = false;
    (async () => {
      const [ans, cds, sgs, lts] = await Promise.all([
        dataService.listAnswers(couple.id),
        dataService.listCountdowns(couple.id),
        dataService.listSongs(couple.id),
        dataService.listFutureLetters(couple.id),
      ]);
      if (cancelled) return;
      setAnswers(ans);
      setCountdowns(cds);
      setSongs(sgs);
      setLetters(lts);
    })();
    return () => {
      cancelled = true;
    };
  }, [couple, dataVersion]);

  useEffect(() => {
    if (tab !== 'countdowns' || !countdowns.length) return;
    const timer = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [tab, countdowns.length]);

  useEffect(() => {
    const partner = members.find((m) => m.user_id !== user?.id);
    if (partner && !letterRecipient) setLetterRecipient(partner.display_name);
  }, [members, user?.id, letterRecipient]);

  const activeDaily = getDailyQuestionForDate(selectedQuestionDate);
  const currentQId = customQuestionIdx !== null ? `q-${customQuestionIdx}` : activeDaily.questionId;
  const currentQuestion =
    customQuestionIdx !== null ? SPECIAL_QUESTIONS_POOL[customQuestionIdx] : activeDaily.questionText;
  const currentAnswers = useMemo(
    () => answers.filter((a) => a.question_id === currentQId),
    [answers, currentQId],
  );
  const myAnswer = useMemo(
    () => currentAnswers.find((a) => a.author_id === user?.id) || null,
    [currentAnswers, user?.id],
  );
  const partnerMember = useMemo(
    () => members.find((m) => m.user_id !== user?.id) || null,
    [members, user?.id],
  );
  const partnerDisplayName =
    partnerMember?.display_name ||
    (user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Taha' : 'Asude');
  const partnerAnswer = useMemo(
    () => currentAnswers.find((a) => a.author_id !== user?.id) || null,
    [currentAnswers, user?.id],
  );

  // Group all answers by question_id for the dedicated "Cevap Arşivimiz" view
  const groupedArchive = useMemo(() => {
    const map = new Map<
      string,
      {
        questionId: string;
        questionText: string;
        dailyDate: string | null;
        latestAt: string;
        items: QuestionAnswer[];
        distinctAuthors: Set<string>;
      }
    >();

    for (const a of answers) {
      const existing = map.get(a.question_id);
      if (existing) {
        existing.items.push(a);
        existing.distinctAuthors.add(a.author_id);
        if (a.answered_at > existing.latestAt) existing.latestAt = a.answered_at;
      } else {
        map.set(a.question_id, {
          questionId: a.question_id,
          questionText: a.question_text,
          dailyDate: a.question_id.startsWith('daily-') ? a.question_id.slice(6) : null,
          latestAt: a.answered_at,
          items: [a],
          distinctAuthors: new Set([a.author_id]),
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.latestAt.localeCompare(a.latestAt));
  }, [answers]);

  const filteredArchive = useMemo(() => {
    const q = archiveSearch.trim().toLocaleLowerCase('tr-TR');
    return groupedArchive.filter((group) => {
      if (archiveFilter === 'both' && group.distinctAuthors.size < 2) return false;
      if (archiveFilter === 'taha' || archiveFilter === 'asude') {
        const hasAuthor = group.items.some(
          (item) => getMemberName(item.author_id, item.author_name).toLocaleLowerCase('tr-TR') === archiveFilter,
        );
        if (!hasAuthor) return false;
      }
      if (q) {
        const matchQ = group.questionText.toLocaleLowerCase('tr-TR').includes(q);
        const matchA = group.items.some(
          (i) =>
            i.answer_text.toLocaleLowerCase('tr-TR').includes(q) ||
            getMemberName(i.author_id, i.author_name).toLocaleLowerCase('tr-TR').includes(q),
        );
        if (!matchQ && !matchA) return false;
      }
      return true;
    });
  }, [groupedArchive, archiveFilter, archiveSearch, getMemberName]);

  const handleSaveAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !answerDraft.trim() || savingAnswer) return;
    setSavingAnswer(true);
    try {
      const saved = await dataService.saveAnswer({
        id: editingAnswerId || undefined,
        couple_id: couple.id,
        question_id: currentQId,
        question_text: currentQuestion,
        answer_text: answerDraft.trim(),
      });
      setAnswers((prev) =>
        editingAnswerId
          ? prev.map((a) => (a.id === saved.id ? saved : a))
          : [saved, ...prev],
      );
      setAnswerDraft('');
      setEditingAnswerId(null);
      bumpDataVersion();
      triggerFloatingHearts();
      showToast(
        `${user?.display_name || 'Sen'} olarak cevabın ${editingAnswerId ? 'güncellendi' : 'kaydedildi'} 💕`,
        'romantic',
      );
      if (mode === 'supabase' && !editingAnswerId) {
        void sendPartnerPush(couple.id, {
          title: `${user?.display_name || 'Sevgilin'} günün sorusunu yanıtladı 💌`,
          body: `"${currentQuestion.slice(0, 70)}"`,
          tag: 'tahasude-question',
        });
      }
    } catch {
      showToast('Cevap kaydedilemedi, lütfen tekrar dene.', 'error');
    } finally {
      setSavingAnswer(false);
    }
  };

  const handleJumpToQuestion = (questionId: string) => {
    setEditingAnswerId(null);
    setAnswerDraft('');
    if (questionId.startsWith('daily-')) {
      setCustomQuestionIdx(null);
      setSelectedQuestionDate(questionId.slice(6));
    } else if (questionId.startsWith('q-')) {
      const parsed = Number(questionId.slice(2));
      if (Number.isInteger(parsed) && parsed >= 0 && parsed < SPECIAL_QUESTIONS_POOL.length) {
        setCustomQuestionIdx(parsed);
      }
    }
    setTab('questions');
  };

  const handleAddCountdown = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !cdTitle.trim() || !cdDate) return;
    const cat = COUNTDOWN_CATEGORIES.find((c) => c.id === cdCategory);
    const saved = await dataService.saveCountdown({
      couple_id: couple.id,
      title: cdTitle.trim(),
      target_date: cdDate,
      category: cdCategory,
      emoji: cat?.emoji || '✨',
      notes: cdNotes.trim(),
    });
    setCountdowns((prev) => [...prev, saved].sort((a, b) => a.target_date.localeCompare(b.target_date)));
    setCdTitle('');
    setCdDate('');
    setCdNotes('');
    bumpDataVersion();
    showToast('Geri sayım eklendi!', 'success');
  };

  const handleAddSong = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !songTitle.trim() || !songArtist.trim()) return;
    const saved = await dataService.saveSong({
      couple_id: couple.id,
      title: songTitle.trim(),
      artist: songArtist.trim(),
      story: songStory.trim(),
      external_url: songUrl.trim(),
    });
    setSongs((prev) => [saved, ...prev]);
    setSongTitle('');
    setSongArtist('');
    setSongStory('');
    setSongUrl('');
    bumpDataVersion();
    showToast('Şarkı listemize eklendi!', 'romantic');
  };

  const handleCreateLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !letterTitle.trim() || !letterContent.trim() || !letterUnlockDate) return;
    const created = await dataService.createFutureLetter({
      couple_id: couple.id,
      recipient_name: letterRecipient.trim() || 'Sevgilim',
      title: letterTitle.trim(),
      content: letterContent.trim(),
      unlock_date: letterUnlockDate,
    });
    setLetters((prev) => [...prev, created].sort((a, b) => a.unlock_date.localeCompare(b.unlock_date)));
    setLetterTitle('');
    setLetterContent('');
    bumpDataVersion();
    showToast('Mektubunuz mühürlendi! Açılma tarihi gelene kadar kilitli kalacak.', 'romantic');
  };

  const tabs: Array<{ id: ExtraTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'questions', label: 'Günün Sorusu', icon: MessageCircleHeart },
    { id: 'answers', label: 'Cevap Arşivimiz', icon: BookHeart },
    { id: 'quiz', label: 'Çift Oyunu', icon: Trophy },
    { id: 'countdowns', label: 'Geri Sayım', icon: Clock },
    { id: 'songs', label: 'Bizim Şarkılarımız', icon: Music },
    { id: 'letters', label: 'Zaman Kapsülüne Mektup', icon: Lock },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="glass-card p-4 sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300 sm:text-xs">
          Eğlenceli &amp; Romantik Ekstralar
        </p>
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-white sm:text-4xl">
          Sürpriz Köşe
        </h1>

        <div className="no-scrollbar mt-4 flex flex-nowrap gap-2 overflow-x-auto pb-0.5 sm:mt-5 sm:flex-wrap sm:overflow-visible">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl px-4 py-2.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                    : 'bg-white/70 text-stone-700 hover:bg-white dark:bg-night-900/60 dark:text-stone-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab: Questions */}
      {tab === 'questions' && (
        <div key="tab-questions" className="animate-tab-enter space-y-5">
          <div className="glass-card p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
                  {customQuestionIdx !== null
                    ? `Sürpriz Soru #${customQuestionIdx + 1}`
                    : selectedQuestionDate === todayIso
                      ? `Bugünün Romantik Sorusu • ${formatShortDate(selectedQuestionDate)}`
                      : `Önceki Gün • ${formatShortDate(selectedQuestionDate)}`}
                </span>
                <span
                  className={`pill-badge ${getPartnerBadgeClass(user?.display_name || 'Taha')}`}
                >
                  Cevaplayan: {user?.display_name || 'Sen'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCustomQuestionIdx(null);
                    setEditingAnswerId(null);
                    setAnswerDraft('');
                    setSelectedQuestionDate((d) => addDaysIso(d, -1));
                  }}
                  className="btn-secondary px-3 py-1.5 text-xs"
                  title="Önceki günün sorusu"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Önceki Gün
                </button>
                {(customQuestionIdx !== null || selectedQuestionDate !== todayIso) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomQuestionIdx(null);
                      setEditingAnswerId(null);
                      setAnswerDraft('');
                      setSelectedQuestionDate(todayIso);
                    }}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    Bugün
                  </button>
                )}
                {customQuestionIdx === null && selectedQuestionDate < todayIso && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAnswerId(null);
                      setAnswerDraft('');
                      setSelectedQuestionDate((d) => addDaysIso(d, 1));
                    }}
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                    title="Sonraki günün sorusu"
                    aria-label="Sonraki gün"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    triggerSparkleBurst(e.clientX, e.clientY);
                    setEditingAnswerId(null);
                    setAnswerDraft('');
                    setCustomQuestionIdx((prev) =>
                      prev === null
                        ? (activeDaily.index + 1) % SPECIAL_QUESTIONS_POOL.length
                        : (prev + 1) % SPECIAL_QUESTIONS_POOL.length,
                    );
                  }}
                  className="btn-secondary group px-3 py-1.5 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180" />
                  Başka Soru
                </button>
              </div>
            </div>

            <h2
              key={currentQId}
              className="animate-fade-up mt-4 font-display text-2xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-4xl"
            >
              {currentQuestion}
            </h2>

            {(!myAnswer || editingAnswerId === myAnswer.id) && (
              <form onSubmit={handleSaveAnswer} className="mt-5 space-y-3">
                <textarea
                  rows={3}
                  required
                  value={answerDraft}
                  onChange={(e) => setAnswerDraft(e.target.value)}
                  placeholder={`${user?.display_name || 'Sen'}, kalbinden geçen cevabı buraya yaz...`}
                  className="glass-input"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button type="submit" disabled={savingAnswer} className="btn-primary text-xs">
                    {editingAnswerId ? 'Cevabımı Güncelle' : 'Cevabımı Kaydet'}
                  </button>
                  {editingAnswerId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAnswerId(null);
                        setAnswerDraft('');
                      }}
                      className="btn-secondary text-xs"
                    >
                      İptal
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* Side-by-Side Couple Answers for This Question */}
            <div className="mt-6 border-t border-stone-200/60 pt-5 dark:border-white/10">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Karşılıklı Cevaplar
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Logged-in Partner's Card */}
                {myAnswer ? (
                  <div className="rounded-2xl bg-white/75 p-4 ring-1 ring-stone-200/60 dark:bg-night-900/55 dark:ring-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`pill-badge ${getPartnerBadgeClass(user?.display_name || myAnswer.author_name)}`}>
                        {getMemberName(myAnswer.author_id, myAnswer.author_name)}
                      </span>
                      <div className="flex items-center gap-1 text-[11px] text-stone-400">
                        <span>{formatShortDate(myAnswer.answered_at)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAnswerId(myAnswer.id);
                            setAnswerDraft(myAnswer.answer_text);
                          }}
                          className="rounded-lg p-1 text-stone-400 transition hover:bg-lavender-50 hover:text-lavender-500 dark:hover:bg-white/10"
                          title="Düzenle"
                          aria-label="Cevabı düzenle"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await dataService.deleteAnswer(myAnswer.id);
                            setAnswers((prev) => prev.filter((x) => x.id !== myAnswer.id));
                            setEditingAnswerId(null);
                            setAnswerDraft('');
                            bumpDataVersion();
                          }}
                          className="rounded-lg p-1 text-stone-400 transition hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                          title="Sil"
                          aria-label="Cevabı sil"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-stone-700 dark:text-stone-200">
                      {myAnswer.answer_text}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-center rounded-2xl border border-dashed border-blush-200/80 bg-blush-50/40 p-4 text-center text-xs text-stone-500 dark:border-white/10 dark:bg-white/5 dark:text-stone-400">
                    {user?.display_name || 'Sen'} henüz bu soruyu yanıtlamadın.
                  </div>
                )}

                {/* Other Partner's Card */}
                {partnerAnswer ? (
                  <div className="rounded-2xl bg-gradient-to-br from-blush-50/70 to-lavender-50/60 p-4 ring-1 ring-blush-100/80 dark:from-blush-500/10 dark:to-lavender-500/10 dark:ring-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`pill-badge ${getPartnerBadgeClass(
                          getMemberName(partnerAnswer.author_id, partnerAnswer.author_name),
                        )}`}
                      >
                        {getMemberName(partnerAnswer.author_id, partnerAnswer.author_name)}
                      </span>
                      <span className="text-[11px] text-stone-400">
                        {formatShortDate(partnerAnswer.answered_at)}
                      </span>
                    </div>
                    <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-stone-700 dark:text-stone-200">
                      {partnerAnswer.answer_text}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-center rounded-2xl border border-dashed border-lavender-200/80 bg-lavender-50/40 p-4 text-center text-xs text-stone-500 dark:border-white/10 dark:bg-white/5 dark:text-stone-400">
                    {partnerDisplayName} henüz bu soruyu yanıtlamadı 💌
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setTab('answers')}
                className="btn-ghost text-xs font-semibold text-blush-500 dark:text-blush-300"
              >
                <span>Tüm Cevap Arşivimizi Gör ({groupedArchive.length})</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Dedicated Answers Archive */}
      {tab === 'answers' && (
        <div key="tab-answers" className="animate-tab-enter space-y-4">
          <div className="glass-card space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
                  Cevap Arşivimiz
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {groupedArchive.length} soru · {answers.length} cevap birikti
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('questions')}
                className="btn-primary text-xs"
              >
                <MessageCircleHeart className="h-3.5 w-3.5" />
                Günün Sorusunu Yanıtla
              </button>
            </div>

            <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
              {(
                [
                  { id: 'all', label: 'Tümü' },
                  { id: 'both', label: 'İkimiz de Yanıtladık 💕' },
                  { id: 'taha', label: 'Taha' },
                  { id: 'asude', label: 'Asude' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setArchiveFilter(f.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    archiveFilter === f.id
                      ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                      : 'bg-white/70 text-stone-600 hover:bg-white dark:bg-white/5 dark:text-stone-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {groupedArchive.length > 0 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={archiveSearch}
                  onChange={(e) => setArchiveSearch(e.target.value)}
                  placeholder="Soru veya cevaplarda ara..."
                  className="glass-input py-2.5 pl-10 text-base sm:text-sm"
                />
              </div>
            )}
          </div>

          {filteredArchive.length > 0 ? (
            <div className="space-y-3">
              {filteredArchive.map((group) => {
                const iAnswered = group.items.some((a) => a.author_id === user?.id);
                return (
                  <div key={group.questionId} className="glass-card p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="pill-badge bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300">
                          {group.dailyDate ? formatShortDate(group.dailyDate) : 'Özel Soru'}
                        </span>
                        {group.distinctAuthors.size >= 2 && (
                          <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
                            İkimiz de yanıtladık 💕
                          </span>
                        )}
                      </div>
                      {!iAnswered && (
                        <button
                          type="button"
                          onClick={() => handleJumpToQuestion(group.questionId)}
                          className="btn-secondary px-3 py-1 text-xs"
                        >
                          Sen de yanıtla
                        </button>
                      )}
                    </div>

                    <h3 className="mt-2.5 font-display text-xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-2xl">
                      {group.questionText}
                    </h3>

                    <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {group.items.map((a) => {
                        const displayName = getMemberName(a.author_id, a.author_name);
                        return (
                          <div
                            key={a.id}
                            className="rounded-2xl bg-white/70 p-3.5 ring-1 ring-stone-200/50 dark:bg-night-900/50 dark:ring-white/10"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`pill-badge ${getPartnerBadgeClass(displayName)}`}>
                                {displayName}
                              </span>
                              <div className="flex items-center gap-1 text-[11px] text-stone-400">
                                <span>{formatShortDate(a.answered_at)}</span>
                                {a.author_id === user?.id && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await dataService.deleteAnswer(a.id);
                                      setAnswers((prev) => prev.filter((x) => x.id !== a.id));
                                      bumpDataVersion();
                                    }}
                                    className="rounded-lg p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                                    title="Sil"
                                    aria-label="Cevabı sil"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-stone-700 dark:text-stone-200">
                              {a.answer_text}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-card p-10 text-center">
              <BookHeart className="mx-auto h-9 w-9 text-blush-300" />
              <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
                {groupedArchive.length === 0
                  ? 'Henüz kaydedilmiş bir cevap yok. Günün romantik sorusunu yanıtlayarak arşivinizi başlatabilirsiniz.'
                  : 'Bu filtreyle eşleşen bir soru veya cevap bulunamadı.'}
              </p>
              {groupedArchive.length === 0 && (
                <button
                  type="button"
                  onClick={() => setTab('questions')}
                  className="btn-primary mt-4 text-xs"
                >
                  Günün Sorusunu Yanıtla
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab: Couple Quiz Mini Game */}
      {tab === 'quiz' && (
        <div key="tab-quiz" className="animate-tab-enter">
          <CoupleQuizTab />
        </div>
      )}

      {/* Tab: Countdowns */}
      {tab === 'countdowns' && (
        <div key="tab-countdowns" className="animate-tab-enter space-y-5">
          <form onSubmit={handleAddCountdown} className="glass-card grid grid-cols-1 gap-3 p-6 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
            <input required value={cdTitle} onChange={(e) => setCdTitle(e.target.value)} placeholder="Etkinlik (örn. Yıl dönümümüz)" className="glass-input" />
            <input required type="datetime-local" value={cdDate} onChange={(e) => setCdDate(e.target.value)} className="glass-input" />
            <select value={cdCategory} onChange={(e) => setCdCategory(e.target.value as CountdownItem['category'])} className="glass-input">
              {COUNTDOWN_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>
              ))}
            </select>
            <input value={cdNotes} onChange={(e) => setCdNotes(e.target.value)} placeholder="Küçük not" className="glass-input" />
            <button type="submit" className="btn-primary px-5">
              <Plus className="h-4 w-4" /> Ekle
            </button>
          </form>

          {countdowns.length ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {countdowns.map((cd) => {
                const diff = computeCountdown(cd.target_date);
                return (
                  <div key={cd.id} className="glass-card p-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-2xl">{cd.emoji}</span>
                        <h3 className="mt-1 font-display text-2xl font-semibold text-stone-900 dark:text-white">
                          {cd.title}
                        </h3>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          {new Date(cd.target_date).toLocaleString('tr-TR')}
                          {getMemberName(cd.created_by) ? ` • Ekleyen: ${getMemberName(cd.created_by)}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await dataService.deleteCountdown(cd.id);
                          setCountdowns((prev) => prev.filter((x) => x.id !== cd.id));
                        }}
                        className="rounded-lg p-1.5 text-stone-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                      {[
                        { label: 'Gün', val: diff.days },
                        { label: 'Saat', val: diff.hours },
                        { label: 'Dk', val: diff.minutes },
                        { label: 'Sn', val: diff.seconds },
                      ].map((box) => (
                        <div key={box.label} className="rounded-2xl bg-gradient-to-br from-blush-50 to-lavender-50 py-3 dark:from-white/10 dark:to-white/5">
                          <div className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                            {String(box.val).padStart(2, '0')}
                          </div>
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                            {box.label}
                          </div>
                        </div>
                      ))}
                    </div>
                    {diff.isPast && <p className="mt-2 text-center text-xs font-medium text-blush-500">Bu özel gün geldi geçti 💕</p>}
                    {cd.notes && <p className="mt-2 text-xs text-stone-600 dark:text-stone-300">{cd.notes}</p>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-card p-10 text-center text-sm text-stone-500">
              Henüz geri sayım eklenmedi. Yıl dönümü, doğum günü veya planlanan bir seyahat ekleyebilirsiniz.
            </div>
          )}
        </div>
      )}

      {/* Tab: Songs */}
      {tab === 'songs' && (
        <div key="tab-songs" className="animate-tab-enter space-y-5">
          <form onSubmit={handleAddSong} className="glass-card space-y-3 p-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input required value={songTitle} onChange={(e) => setSongTitle(e.target.value)} placeholder="Şarkı adı *" className="glass-input" />
              <input required value={songArtist} onChange={(e) => setSongArtist(e.target.value)} placeholder="Sanatçı *" className="glass-input" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.5fr_1fr]">
              <input value={songStory} onChange={(e) => setSongStory(e.target.value)} placeholder="Bu şarkı neden bizim için özel?" className="glass-input" />
              <input value={songUrl} onChange={(e) => setSongUrl(e.target.value)} placeholder="Spotify / YouTube linki (isteğe bağlı)" className="glass-input" />
            </div>
            <button type="submit" className="btn-primary text-xs">
              <Music className="h-4 w-4" /> Şarkıyı Ekle
            </button>
          </form>

          {songs.length ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {songs.map((song) => (
                <div key={song.id} className="glass-card-hover flex items-start gap-4 p-5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-stone-800 via-purple-900 to-blush-500 text-white shadow-md">
                    <Music className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display text-2xl font-semibold text-stone-900 dark:text-white">
                      {song.title}
                    </h3>
                    <p className="text-xs font-medium text-lavender-500 dark:text-lavender-300">{song.artist}</p>
                    {song.story && <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-300">{song.story}</p>}
                    {song.external_url && <MediaEmbedPlayer urlOrText={song.external_url} compact />}
                    <div className="mt-3 flex items-center justify-between text-[11px] text-stone-400">
                      <span>Ekleyen: {song.added_by_name}</span>
                      <div className="flex items-center gap-2">
                        {song.external_url && (
                          <a
                            href={song.external_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-blush-500 hover:underline"
                          >
                            Dinle <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await dataService.deleteSong(song.id);
                            setSongs((prev) => prev.filter((x) => x.id !== song.id));
                          }}
                          className="text-stone-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-card p-10 text-center text-sm text-stone-500">
              Henüz şarkı eklenmedi. Sizi birbirinize hatırlatan ilk şarkıyı ekleyin.
            </div>
          )}
        </div>
      )}

      {/* Tab: Future Letters */}
      {tab === 'letters' && (
        <div key="tab-letters" className="animate-tab-enter space-y-5">
          <form onSubmit={handleCreateLetter} className="glass-card space-y-4 p-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
                Geleceğe Mektup Yaz
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Açılma tarihi gelene kadar mektubun içeriği sunucu tarafında kilitli tutulur ve görüntülenmez.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input required value={letterTitle} onChange={(e) => setLetterTitle(e.target.value)} placeholder="Mektup başlığı *" className="glass-input" />
              <input value={letterRecipient} onChange={(e) => setLetterRecipient(e.target.value)} placeholder="Kime?" className="glass-input" />
              <input required type="date" min={getTodayIso()} value={letterUnlockDate} onChange={(e) => setLetterUnlockDate(e.target.value)} className="glass-input" />
            </div>
            <textarea
              required
              rows={4}
              value={letterContent}
              onChange={(e) => setLetterContent(e.target.value)}
              placeholder="Gelecekteki bizlere veya sevgiline söylemek istediklerini yaz..."
              className="glass-input"
            />
            <button type="submit" className="btn-primary text-xs">
              <Lock className="h-3.5 w-3.5" />
              Mektubu Mühürle &amp; Zaman Kapsülüne Koy
            </button>
          </form>

          {letters.length ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {letters.map((letter) => {
                const remain = daysUntilDate(letter.unlock_date);
                return (
                  <div key={letter.id} className="glass-card flex flex-col justify-between p-6">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`pill-badge ${
                            letter.is_unlocked
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200'
                              : 'bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200'
                          }`}
                        >
                          {letter.is_unlocked ? (
                            <>
                              <MailOpen className="h-3 w-3" /> Açılmaya Hazır
                            </>
                          ) : (
                            <>
                              <Lock className="h-3 w-3" /> Kilitli • {Math.max(1, remain)} gün kaldı
                            </>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            requestConfirm({
                              title: 'Mektubu Sil',
                              message: `"${letter.title}" mektubu kalıcı olarak silinecek.`,
                              confirmLabel: 'Sil',
                              danger: true,
                              onConfirm: async () => {
                                await dataService.deleteFutureLetter(letter.id);
                                setLetters((prev) => prev.filter((x) => x.id !== letter.id));
                              },
                            })
                          }
                          className="rounded-lg p-1 text-stone-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <h3 className="mt-3 font-display text-2xl font-semibold text-stone-900 dark:text-white">
                        {letter.title}
                      </h3>
                      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                        {letter.author_name} → {letter.recipient_name} • Açılma: {formatShortDate(letter.unlock_date)}
                      </p>
                    </div>

                    <div className="mt-5">
                      {letter.is_unlocked && letter.content !== null ? (
                        <button type="button" onClick={() => setOpenLetter(letter)} className="btn-primary w-full text-xs">
                          <MailOpen className="h-4 w-4" /> Mektubu Aç ve Oku
                        </button>
                      ) : (
                        <div className="rounded-2xl border border-dashed border-blush-200 bg-blush-50/50 p-3 text-center text-xs text-stone-500 dark:border-white/10 dark:bg-white/5 dark:text-stone-400">
                          💌 Mühürlü zarf — {formatShortDate(letter.unlock_date)} tarihinde açılacak.
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-card p-10 text-center text-sm text-stone-500">
              Henüz zaman kapsülüne bırakılmış bir mektup yok.
            </div>
          )}
        </div>
      )}

      {/* Unlocked Letter Reader Modal */}
      {openLetter && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-sm"
          onClick={() => setOpenLetter(null)}
        >
          <div className="glass-card animate-fade-up max-h-[85vh] w-full max-w-xl overflow-y-auto p-8" onClick={(e) => e.stopPropagation()}>
            <p className="text-xs font-semibold uppercase tracking-widest text-blush-500">
              {openLetter.author_name} → {openLetter.recipient_name}
            </p>
            <h2 className="mt-2 font-display text-4xl font-semibold text-stone-900 dark:text-white">
              {openLetter.title}
            </h2>
            <p className="mt-1 text-xs text-stone-400">Açılma tarihi: {formatShortDate(openLetter.unlock_date)}</p>
            <div className="my-6 whitespace-pre-wrap rounded-2xl bg-cream-50/80 p-6 font-display text-xl leading-relaxed text-stone-800 dark:bg-night-900/70 dark:text-stone-100">
              {openLetter.content}
            </div>
            <button type="button" onClick={() => setOpenLetter(null)} className="btn-primary w-full">
              Kapat
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
