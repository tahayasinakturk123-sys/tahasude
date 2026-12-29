import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dices,
  Edit3,
  EyeOff,
  PenLine,
  Plus,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  FINISH_SENTENCE_PROMPTS,
  SENTENCE_CATEGORIES,
  type SentenceCategory,
} from '../lib/gameQuestions';
import { triggerConfetti, triggerFloatingHearts, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import type { QuestionAnswer } from '../types';

interface FinishSentenceTabProps {
  answers: QuestionAnswer[];
  onAnswerSaved: (saved: QuestionAnswer, wasEdit: boolean) => void;
}

interface ParsedSentenceAnswer {
  text: string;
  reaction: string;
}

interface DeckCard {
  questionId: string;
  prompt: string;
  category: 'taha' | 'asude' | 'funny' | 'romantic' | 'secret' | 'wild' | 'custom';
  isCustom: boolean;
}

const REACTIONS: Array<{ emoji: string; label: string }> = [
  { emoji: '🎯', label: 'Tam isabet' },
  { emoji: '😂', label: 'Çok güldüm' },
  { emoji: '💕', label: 'Eridim' },
  { emoji: '😮', label: 'Beklemezdim' },
];

function parseSentenceAnswer(raw: string): ParsedSentenceAnswer {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { text: '', reaction: '' };
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { t?: unknown; r?: unknown };
      if (typeof parsed.t === 'string') {
        return {
          text: parsed.t.trim(),
          reaction: typeof parsed.r === 'string' ? parsed.r : '',
        };
      }
    } catch {
      // Fallback to raw text
    }
  }
  return { text: trimmed, reaction: '' };
}

function encodeSentenceAnswer(text: string, reaction?: string): string {
  const cleanText = text.trim().slice(0, 220);
  const payload: { t: string; r?: string } = { t: cleanText };
  if (reaction) payload.r = reaction;
  return JSON.stringify(payload);
}

function ensureEllipsis(raw: string): string {
  const clean = raw.trim().replace(/\.+$/, '').trim();
  return clean ? `${clean}...` : '';
}

function getPromptPrefix(prompt: string): string {
  return prompt.replace(/\.\.\.$/, '').trim();
}

function isAsudeName(name: string): boolean {
  return name.trim().toLocaleLowerCase('tr-TR') === 'asude';
}

export const FinishSentenceTab: React.FC<FinishSentenceTabProps> = ({ answers, onAnswerSaved }) => {
  const { couple, user, members, mode, getMemberName, showToast } = useUniverse();

  const [category, setCategory] = useState<SentenceCategory>('all');
  const [cursor, setCursor] = useState(0);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Custom composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [customEnding, setCustomEnding] = useState('');

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return isAsudeName(user?.display_name || '') ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  const sentenceAnswers = useMemo(
    () => answers.filter((a) => a.question_id.startsWith('sentence-')),
    [answers],
  );

  // Group answers by question_id
  const byId = useMemo(() => {
    const map = new Map<string, QuestionAnswer[]>();
    for (const a of sentenceAnswers) {
      const list = map.get(a.question_id) || [];
      list.push(a);
      map.set(a.question_id, list);
    }
    return map;
  }, [sentenceAnswers]);

  // Discover custom prompts shared by either partner
  const fullDeck = useMemo<DeckCard[]>(() => {
    const builtIn: DeckCard[] = FINISH_SENTENCE_PROMPTS.map((item) => ({
      questionId: `sentence-${item.id}`,
      prompt: item.prompt,
      category: item.category,
      isCustom: false,
    }));

    const customCards: DeckCard[] = [];
    const seenCustom = new Set<string>();
    for (const a of sentenceAnswers) {
      if (!a.question_id.startsWith('sentence-custom-') || seenCustom.has(a.question_id)) continue;
      seenCustom.add(a.question_id);
      customCards.push({
        questionId: a.question_id,
        prompt: ensureEllipsis(a.question_text) || 'Özel cümlemiz...',
        category: 'custom',
        isCustom: true,
      });
    }
    // Newest custom cards first for easy access
    customCards.sort((a, b) => b.questionId.localeCompare(a.questionId));
    return [...customCards, ...builtIn];
  }, [sentenceAnswers]);

  const stats = useMemo(() => {
    let bothCount = 0;
    let waitingCount = 0;
    const playedIds = new Set<string>();
    const waitingIds = new Set<string>();

    for (const card of fullDeck) {
      const rows = byId.get(card.questionId) || [];
      if (!rows.length) continue;
      playedIds.add(card.questionId);
      const hasMine = rows.some((r) => r.author_id === user?.id && parseSentenceAnswer(r.answer_text).text);
      const hasPartner = rows.some((r) => r.author_id !== user?.id && parseSentenceAnswer(r.answer_text).text);
      if (hasMine && hasPartner) bothCount += 1;
      if (hasPartner && !hasMine) {
        waitingCount += 1;
        waitingIds.add(card.questionId);
      }
    }

    const customCount = fullDeck.filter((c) => c.isCustom).length;
    return { bothCount, waitingCount, playedCount: playedIds.size, customCount, waitingIds };
  }, [fullDeck, byId, user?.id]);

  const filteredPool = useMemo(() => {
    if (category === 'all') return fullDeck;
    if (category === 'custom') return fullDeck.filter((c) => c.isCustom);
    if (category === 'waiting') return fullDeck.filter((c) => stats.waitingIds.has(c.questionId));
    return fullDeck.filter((c) => c.category === category);
  }, [fullDeck, category, stats.waitingIds]);

  const safePool = filteredPool.length ? filteredPool : fullDeck;
  const safeIdx = safePool.length ? ((cursor % safePool.length) + safePool.length) % safePool.length : 0;
  const activeCard = safePool[safeIdx];

  const activeRows = byId.get(activeCard.questionId) || [];
  const myRow = activeRows.find((r) => r.author_id === user?.id) || null;
  const partnerRow = activeRows.find((r) => r.author_id !== user?.id) || null;
  const myParsed = parseSentenceAnswer(myRow?.answer_text || '');
  const partnerParsed = parseSentenceAnswer(partnerRow?.answer_text || '');

  const bothAnswered = Boolean(myParsed.text && partnerParsed.text);
  const myIsAsude = isAsudeName(user?.display_name || '');
  const partnerIsAsude = isAsudeName(partnerName);

  const resetComposer = () => {
    setDraft('');
    setEditing(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !user || !draft.trim() || saving) return;
    setSaving(true);
    try {
      const saved = await dataService.saveAnswer({
        id: myRow?.id,
        couple_id: couple.id,
        question_id: activeCard.questionId,
        question_text: activeCard.prompt,
        answer_text: encodeSentenceAnswer(draft, myParsed.reaction),
      });
      onAnswerSaved(saved, Boolean(myRow));
      setDraft('');
      setEditing(false);

      if (partnerParsed.text) {
        triggerConfetti(2000);
        showToast('İki cümle de açıldı! Bak bakalım neler yazdınız 😂💕', 'romantic');
      } else {
        triggerFloatingHearts();
        showToast(`Gizli devamın kaydedildi! ${partnerName} yazınca açılacak 👀`, 'romantic');
      }

      if (mode === 'supabase' && !myRow) {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} bir cümle tamamladı ✍️`,
          body: `"${activeCard.prompt}"`,
          tag: 'tahasude-sentence',
        });
      }
    } catch {
      showToast('Cümle kaydedilemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReaction = async (emoji: string, e: React.MouseEvent<HTMLButtonElement>) => {
    if (!couple || !user || !myRow || !myParsed.text || saving) return;
    setSaving(true);
    try {
      const nextReaction = myParsed.reaction === emoji ? '' : emoji;
      const saved = await dataService.saveAnswer({
        id: myRow.id,
        couple_id: couple.id,
        question_id: activeCard.questionId,
        question_text: activeCard.prompt,
        answer_text: encodeSentenceAnswer(myParsed.text, nextReaction),
      });
      onAnswerSaved(saved, true);
      if (nextReaction) triggerSparkleBurst(e.clientX, e.clientY);
    } catch {
      showToast('Tepki kaydedilemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !user || saving) return;
    const formattedPrompt = ensureEllipsis(customPrompt);
    if (!formattedPrompt || !customEnding.trim()) return;
    setSaving(true);
    try {
      const newQId = `sentence-custom-${Date.now()}`;
      const saved = await dataService.saveAnswer({
        couple_id: couple.id,
        question_id: newQId,
        question_text: formattedPrompt,
        answer_text: encodeSentenceAnswer(customEnding),
      });
      onAnswerSaved(saved, false);
      setCustomPrompt('');
      setCustomEnding('');
      setComposerOpen(false);
      setCategory('custom');
      setCursor(0);
      resetComposer();
      triggerFloatingHearts();
      showToast('Özel cümlen eklendi! Sıra sevgilinde ✍️💕', 'romantic');
      if (mode === 'supabase') {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} sana özel bir yarım cümle bıraktı ✍️`,
          body: `"${formattedPrompt}"`,
          tag: 'tahasude-sentence',
        });
      }
    } catch {
      showToast('Özel cümle eklenemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRandom = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerSparkleBurst(e.clientX, e.clientY);
    resetComposer();
    if (safePool.length <= 1) return;
    let next = Math.floor(Math.random() * safePool.length);
    if (next === safeIdx) next = (next + 1) % safePool.length;
    setCursor(next);
  };

  const jumpToCard = (questionId: string) => {
    setCategory('all');
    const idx = fullDeck.findIndex((c) => c.questionId === questionId);
    if (idx !== -1) {
      setCursor(idx);
      resetComposer();
      setHistoryOpen(false);
    }
  };

  const prefix = getPromptPrefix(activeCard.prompt);
  const categoryLabel = activeCard.isCustom
    ? 'Özel Cümle ✨'
    : SENTENCE_CATEGORIES.find((c) => c.id === activeCard.category)?.label || 'Cümle';

  return (
    <div className="space-y-4">
      {/* Header & Filter Card */}
      <div className="glass-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
              <PenLine className="h-5 w-5 text-blush-500 dark:text-blush-300" />
              Cümlemi Tamamla ✍️
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {stats.bothCount > 0
                ? `${stats.bothCount} cümle karşılıklı açıldı · ${fullDeck.length} kart`
                : `${fullDeck.length} eğlenceli yarım cümle — ikiniz de yazınca açılır!`}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
              #{safeIdx + 1} / {safePool.length}
            </span>
            <button
              type="button"
              onClick={() => setComposerOpen((v) => !v)}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              {composerOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              Özel Cümle
            </button>
          </div>
        </div>

        {/* Category Filter Rail */}
        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {SENTENCE_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategory(c.id);
                setCursor(0);
                resetComposer();
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                category === c.id
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-white/80 text-stone-600 hover:bg-white dark:bg-white/5 dark:text-stone-300'
              }`}
            >
              {c.label}
            </button>
          ))}
          {stats.customCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setCategory('custom');
                setCursor(0);
                resetComposer();
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                category === 'custom'
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200'
              }`}
            >
              Özel ✨ ({stats.customCount})
            </button>
          )}
          {stats.waitingCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setCategory('waiting');
                setCursor(0);
                resetComposer();
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                category === 'waiting'
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-200'
              }`}
            >
              Bekleyenler 👀 ({stats.waitingCount})
            </button>
          )}
        </div>
      </div>

      {/* Inline Custom Half-Sentence Composer */}
      {composerOpen && (
        <form onSubmit={handleCreateCustom} className="glass-card animate-tab-enter space-y-3 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-white">
              Kendi Yarım Cümleni Ekle ✨
            </h3>
          </div>
          <input
            type="text"
            required
            maxLength={140}
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Yarım cümlen (ör. Asude kahvesini içerken...)"
            className="glass-input text-base sm:text-sm"
          />
          <input
            type="text"
            required
            maxLength={200}
            value={customEnding}
            onChange={(e) => setCustomEnding(e.target.value)}
            placeholder="Senin gizli devamın..."
            className="glass-input text-base sm:text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className="btn-primary px-4 py-2 text-xs">
              <PenLine className="h-3.5 w-3.5" />
              Ekle &amp; Gizlice Kaydet
            </button>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="btn-secondary px-4 py-2 text-xs"
            >
              Vazgeç
            </button>
          </div>
        </form>
      )}

      {/* Main Interactive Stage */}
      <div className="glass-card space-y-5 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`pill-badge ${
              activeCard.isCustom
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                : 'bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200'
            }`}
          >
            {categoryLabel}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                resetComposer();
                setCursor((c) => c - 1);
              }}
              className="btn-secondary p-2"
              aria-label="Önceki cümle"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={handleRandom} className="btn-primary px-3.5 py-2 text-xs">
              <Dices className="h-3.5 w-3.5" />
              Rastgele
            </button>
            <button
              type="button"
              onClick={() => {
                resetComposer();
                setCursor((c) => c + 1);
              }}
              className="btn-secondary p-2"
              aria-label="Sonraki cümle"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Prompt Display with Glowing Blank */}
        <div key={activeCard.questionId} className="animate-tab-enter py-2 text-center">
          <h3 className="font-display text-3xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-4xl">
            {prefix}{' '}
            <span className="inline-block border-b-2 border-dashed border-blush-400 px-3 text-blush-400 dark:border-blush-300 dark:text-blush-300">
              ____
            </span>
          </h3>
        </div>

        {/* Blind Lock Banner when Partner Finished First */}
        {!myParsed.text && partnerParsed.text && (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-amber-50/90 px-4 py-2.5 text-center text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
            <EyeOff className="h-4 w-4 shrink-0" />
            <span>{partnerName} bu cümleyi gizlice tamamladı 🔒 — görmek için kendi devamını yaz!</span>
          </div>
        )}

        {/* Own Completion Form */}
        {(!myParsed.text || editing) && (
          <form onSubmit={handleSave} className="space-y-3">
            <input
              type="text"
              required
              maxLength={220}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`${user?.display_name || 'Sen'}, cümlenin devamını gizlice yaz...`}
              className="glass-input text-base sm:text-sm"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" disabled={saving || !draft.trim()} className="btn-primary px-4 py-2 text-xs">
                <PenLine className="h-3.5 w-3.5" />
                {editing ? 'Cümlemi Güncelle' : 'Gizlice Kaydet'}
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setDraft('');
                  }}
                  className="btn-secondary px-4 py-2 text-xs"
                >
                  İptal
                </button>
              )}
            </div>
          </form>
        )}

        {/* Waiting For Partner State */}
        {myParsed.text && !partnerParsed.text && !editing && (
          <div className="space-y-3">
            <div
              className={`rounded-3xl p-4 ring-1 ${
                myIsAsude
                  ? 'bg-blush-50/85 ring-blush-200/80 dark:bg-blush-500/15 dark:ring-blush-400/20'
                  : 'bg-lavender-50/85 ring-lavender-200/80 dark:bg-lavender-500/15 dark:ring-lavender-400/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`pill-badge ${
                    myIsAsude
                      ? 'bg-blush-100 text-blush-500 dark:bg-blush-500/25 dark:text-blush-200'
                      : 'bg-lavender-100 text-lavender-500 dark:bg-lavender-500/25 dark:text-lavender-200'
                  }`}
                >
                  {user?.display_name || 'Sen'} · Kaydedildi
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(myParsed.text);
                    setEditing(true);
                  }}
                  className="rounded-lg p-1.5 text-stone-500 transition hover:bg-white/70 hover:text-stone-800 dark:text-stone-300 dark:hover:bg-white/10"
                  aria-label="Cümleyi düzenle"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-stone-700 dark:text-stone-200">
                {prefix}{' '}
                <strong className={myIsAsude ? 'text-blush-600 dark:text-blush-200' : 'text-lavender-600 dark:text-lavender-200'}>
                  {myParsed.text}
                </strong>
              </p>
            </div>

            <div className="rounded-2xl border border-dashed border-stone-200 bg-white/50 px-4 py-3 text-center text-xs text-stone-500 dark:border-white/10 dark:bg-white/5 dark:text-stone-400">
              💌 {partnerName} de kendi devamını yazdığında ikinizin cümleleri yan yana açılacak!
            </div>
          </div>
        )}

        {/* Both Answered — Side-by-Side Reveal + Reactions */}
        {bothAnswered && !editing && (
          <div className="animate-tab-enter space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div
                className={`rounded-3xl p-4 ring-1 ${
                  myIsAsude
                    ? 'bg-blush-50/90 ring-blush-200 dark:bg-blush-500/15 dark:ring-blush-400/25'
                    : 'bg-lavender-50/90 ring-lavender-200 dark:bg-lavender-500/15 dark:ring-lavender-400/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`pill-badge ${
                      myIsAsude
                        ? 'bg-blush-100 text-blush-500 dark:bg-blush-500/25 dark:text-blush-200'
                        : 'bg-lavender-100 text-lavender-500 dark:bg-lavender-500/25 dark:text-lavender-200'
                    }`}
                  >
                    {user?.display_name || 'Sen'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {partnerParsed.reaction && (
                      <span className="rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-medium text-stone-600 shadow-sm dark:bg-night-900/70 dark:text-stone-200">
                        {partnerName}: {partnerParsed.reaction}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(myParsed.text);
                        setEditing(true);
                      }}
                      className="rounded-lg p-1 text-stone-400 transition hover:bg-white/70 hover:text-stone-700 dark:hover:bg-white/10"
                      aria-label="Cümleyi düzenle"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-stone-700 dark:text-stone-200">
                  {prefix}{' '}
                  <strong className={myIsAsude ? 'text-blush-600 dark:text-blush-200' : 'text-lavender-600 dark:text-lavender-200'}>
                    {myParsed.text}
                  </strong>
                </p>
              </div>

              <div
                className={`rounded-3xl p-4 ring-1 ${
                  partnerIsAsude
                    ? 'bg-blush-50/90 ring-blush-200 dark:bg-blush-500/15 dark:ring-blush-400/25'
                    : 'bg-lavender-50/90 ring-lavender-200 dark:bg-lavender-500/15 dark:ring-lavender-400/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`pill-badge ${
                      partnerIsAsude
                        ? 'bg-blush-100 text-blush-500 dark:bg-blush-500/25 dark:text-blush-200'
                        : 'bg-lavender-100 text-lavender-500 dark:bg-lavender-500/25 dark:text-lavender-200'
                    }`}
                  >
                    {partnerName}
                  </span>
                  {myParsed.reaction && (
                    <span className="rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-medium text-stone-600 shadow-sm dark:bg-night-900/70 dark:text-stone-200">
                      Tepkin: {myParsed.reaction}
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-stone-700 dark:text-stone-200">
                  {prefix}{' '}
                  <strong className={partnerIsAsude ? 'text-blush-600 dark:text-blush-200' : 'text-lavender-600 dark:text-lavender-200'}>
                    {partnerParsed.text}
                  </strong>
                </p>
              </div>
            </div>

            {/* One-tap Reaction Strip */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
              <span className="mr-1 text-[11px] font-medium text-stone-400">
                {partnerName}’in cevabına tepki:
              </span>
              {REACTIONS.map((r) => {
                const active = myParsed.reaction === r.emoji;
                return (
                  <button
                    key={r.emoji}
                    type="button"
                    disabled={saving}
                    onClick={(e) => handleReaction(r.emoji, e)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                      active
                        ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                        : 'bg-white/80 text-stone-600 ring-1 ring-stone-200/70 hover:bg-white dark:bg-white/5 dark:text-stone-200 dark:ring-white/10'
                    }`}
                  >
                    <span>{r.emoji}</span>
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Collapsible History */}
      {stats.playedCount > 0 && (
        <div className="glass-card p-4">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-semibold text-stone-600 dark:text-stone-300"
          >
            <span>Tamamlanan Cümleler ({stats.playedCount})</span>
            {historyOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {historyOpen && (
            <div className="animate-tab-enter mt-3 space-y-2 border-t border-stone-200/60 pt-3 dark:border-white/10">
              {fullDeck
                .filter((c) => byId.has(c.questionId))
                .map((c) => {
                  const rows = byId.get(c.questionId) || [];
                  const authorNames = rows
                    .filter((r) => parseSentenceAnswer(r.answer_text).text)
                    .map((r) => getMemberName(r.author_id, r.author_name));
                  const both = rows.length >= 2;
                  return (
                    <button
                      key={c.questionId}
                      type="button"
                      onClick={() => jumpToCard(c.questionId)}
                      className="flex w-full items-center justify-between gap-2 rounded-2xl bg-white/70 px-3.5 py-2.5 text-left text-xs transition hover:bg-white dark:bg-white/5 dark:hover:bg-white/10"
                    >
                      <span className="truncate font-medium text-stone-700 dark:text-stone-200">
                        {c.isCustom ? '✨ ' : ''}
                        {c.prompt}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          both
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200'
                        }`}
                      >
                        {both ? 'Açıldı 💕' : `${authorNames[0] || '1/2'} yazdı`}
                      </span>
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
