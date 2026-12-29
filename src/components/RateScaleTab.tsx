import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dices,
  EyeOff,
  Flame,
  Plus,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { RATE_CATEGORIES, RATE_SCALE_TOPICS, type RateCategory } from '../lib/gameQuestions';
import { triggerConfetti, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import type { QuestionAnswer } from '../types';

interface RateScaleTabProps {
  answers: QuestionAnswer[];
  onAnswerSaved: (saved: QuestionAnswer, wasEdit: boolean) => void;
}

interface ParsedRateAnswer {
  score: number | null;
  note: string;
}

interface RateCard {
  questionId: string;
  topic: string;
  emoji: string;
  category: 'food' | 'love' | 'daily' | 'hottakes' | 'social' | 'travel' | 'custom';
  isCustom: boolean;
}

function parseRateAnswer(raw: string): ParsedRateAnswer {
  if (!raw) return { score: null, note: '' };
  const idx = raw.indexOf('::');
  const head = (idx === -1 ? raw : raw.slice(0, idx)).trim();
  const note = idx === -1 ? '' : raw.slice(idx + 2).trim();
  const num = Number(head);
  if (Number.isInteger(num) && num >= 1 && num <= 10) {
    return { score: num, note };
  }
  return { score: null, note: '' };
}

function encodeRateAnswer(score: number, note: string): string {
  const cleanNote = note.trim().slice(0, 120);
  return cleanNote ? `${score}::${cleanNote}` : String(score);
}

function getMoodCaption(score: number): string {
  if (score <= 2) return 'Asla 🥶';
  if (score <= 4) return 'Pek sevmem 😕';
  if (score <= 6) return 'İdare eder 😐';
  if (score <= 8) return 'Çok severim 😍';
  return 'Efsane 🔥';
}

function getScoreButtonColor(n: number, selected: boolean): string {
  if (n <= 2) {
    return selected
      ? 'bg-sky-500 text-white ring-2 ring-sky-300 shadow-md'
      : 'bg-sky-50/90 text-sky-700 ring-1 ring-sky-200/80 dark:bg-sky-500/15 dark:text-sky-200 dark:ring-sky-400/20';
  }
  if (n <= 4) {
    return selected
      ? 'bg-lavender-500 text-white ring-2 ring-lavender-300 shadow-md'
      : 'bg-lavender-50/90 text-lavender-600 ring-1 ring-lavender-200/80 dark:bg-lavender-500/15 dark:text-lavender-200 dark:ring-lavender-400/20';
  }
  if (n <= 6) {
    return selected
      ? 'bg-amber-500 text-white ring-2 ring-amber-300 shadow-md'
      : 'bg-amber-50/90 text-amber-700 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/20';
  }
  if (n <= 8) {
    return selected
      ? 'bg-rose-500 text-white ring-2 ring-rose-300 shadow-md'
      : 'bg-rose-50/90 text-rose-600 ring-1 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-400/20';
  }
  return selected
    ? 'bg-gradient-to-br from-blush-500 to-rose-500 text-white ring-2 ring-blush-300 shadow-md'
    : 'bg-gradient-to-br from-blush-100 to-rose-100 text-blush-600 ring-1 ring-blush-200/80 dark:from-blush-500/25 dark:to-rose-500/20 dark:text-blush-200 dark:ring-blush-400/25';
}

function getVerdictBanner(diff: number, myScore: number): { text: string; tone: string } {
  if (diff === 0) {
    return {
      text: `🎯 TAM İSABET! İkiniz de ${myScore}/10 verdiniz — Ruh ikizi!`,
      tone: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/25',
    };
  }
  if (diff === 1) {
    return {
      text: '💕 Neredeyse aynı! Sadece 1 puan fark!',
      tone: 'bg-emerald-50/80 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/20',
    };
  }
  if (diff <= 3) {
    return {
      text: '✨ Yakın zevkler! Küçük bir fark ama anlaşılır.',
      tone: 'bg-lavender-50 text-lavender-600 ring-1 ring-lavender-200 dark:bg-lavender-500/15 dark:text-lavender-200 dark:ring-lavender-400/25',
    };
  }
  if (diff <= 5) {
    return {
      text: '👀 İlginç fark! Biriniz daha çok seviyor.',
      tone: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/25',
    };
  }
  return {
    text: `🔥 TAM ZIT KUTUPLAR! ${diff} puan fark — tartışma başlasın! 😂`,
    tone: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-400/25',
  };
}

function isAsudeName(name: string): boolean {
  return name.trim().toLocaleLowerCase('tr-TR') === 'asude';
}

function splitCustomQuestionText(raw: string): { emoji: string; topic: string } {
  const clean = (raw || '').trim();
  if (clean.startsWith('✨ ')) return { emoji: '✨', topic: clean.slice(2).trim() };
  return { emoji: '✨', topic: clean || 'Özel Konu' };
}

export const RateScaleTab: React.FC<RateScaleTabProps> = ({ answers, onAnswerSaved }) => {
  const { couple, user, members, mode, getMemberName, showToast } = useUniverse();

  const [category, setCategory] = useState<RateCategory>('all');
  const [cursor, setCursor] = useState(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Custom topic composer
  const [composerOpen, setComposerOpen] = useState(false);
  const [customTopic, setCustomTopic] = useState('');
  const [customScore, setCustomScore] = useState<number>(8);

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return isAsudeName(user?.display_name || '') ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  const rateAnswers = useMemo(
    () => answers.filter((a) => a.question_id.startsWith('rate-')),
    [answers],
  );

  const byId = useMemo(() => {
    const map = new Map<string, QuestionAnswer[]>();
    for (const a of rateAnswers) {
      const list = map.get(a.question_id) || [];
      list.push(a);
      map.set(a.question_id, list);
    }
    return map;
  }, [rateAnswers]);

  const fullDeck = useMemo<RateCard[]>(() => {
    const builtIn: RateCard[] = RATE_SCALE_TOPICS.map((item) => ({
      questionId: `rate-${item.id}`,
      topic: item.topic,
      emoji: item.emoji,
      category: item.category,
      isCustom: false,
    }));

    const customCards: RateCard[] = [];
    const seen = new Set<string>();
    for (const a of rateAnswers) {
      if (!a.question_id.startsWith('rate-custom-') || seen.has(a.question_id)) continue;
      seen.add(a.question_id);
      const { emoji, topic } = splitCustomQuestionText(a.question_text);
      customCards.push({
        questionId: a.question_id,
        topic,
        emoji,
        category: 'custom',
        isCustom: true,
      });
    }
    customCards.sort((a, b) => b.questionId.localeCompare(a.questionId));
    return [...customCards, ...builtIn];
  }, [rateAnswers]);

  // Live "Zevk Uyumu" dashboard metrics
  const stats = useMemo(() => {
    let bothCount = 0;
    let exactOrClose = 0;
    let compatibilitySum = 0;
    let maxDiff = -1;
    let maxDiffCard: RateCard | null = null;
    let waitingCount = 0;
    const waitingIds = new Set<string>();
    let playedCount = 0;

    for (const card of fullDeck) {
      const rows = byId.get(card.questionId) || [];
      if (!rows.length) continue;
      playedCount += 1;

      const my = rows.find((r) => r.author_id === user?.id);
      const partner = rows.find((r) => r.author_id !== user?.id);
      const myScore = parseRateAnswer(my?.answer_text || '').score;
      const partnerScore = parseRateAnswer(partner?.answer_text || '').score;

      if (partnerScore !== null && myScore === null) {
        waitingCount += 1;
        waitingIds.add(card.questionId);
      }

      if (myScore !== null && partnerScore !== null) {
        bothCount += 1;
        const diff = Math.abs(myScore - partnerScore);
        compatibilitySum += 1 - diff / 9;
        if (diff <= 1) exactOrClose += 1;
        if (diff > maxDiff) {
          maxDiff = diff;
          maxDiffCard = card;
        }
      }
    }

    const customCount = fullDeck.filter((c) => c.isCustom).length;
    const compatibilityPct = bothCount > 0 ? Math.round((compatibilitySum / bothCount) * 100) : 0;

    return {
      bothCount,
      exactOrClose,
      compatibilityPct,
      maxDiff: maxDiff >= 0 ? maxDiff : 0,
      maxDiffCard,
      waitingCount,
      waitingIds,
      playedCount,
      customCount,
    };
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
  const myParsed = parseRateAnswer(myRow?.answer_text || '');
  const partnerParsed = parseRateAnswer(partnerRow?.answer_text || '');

  const bothRated = myParsed.score !== null && partnerParsed.score !== null;
  const scoreDiff = bothRated ? Math.abs(myParsed.score! - partnerParsed.score!) : 0;

  const tahaPin = isAsudeName(user?.display_name || '')
    ? { score: partnerParsed.score, label: 'Taha' }
    : { score: myParsed.score, label: 'Taha' };
  const asudePin = isAsudeName(user?.display_name || '')
    ? { score: myParsed.score, label: 'Asude' }
    : { score: partnerParsed.score, label: 'Asude' };

  const handleRate = async (
    score: number,
    e?: React.MouseEvent<HTMLButtonElement>,
    explicitNote?: string,
  ) => {
    if (!couple || !user || saving) return;
    setSaving(true);
    const noteToUse = explicitNote !== undefined ? explicitNote : noteDraft || myParsed.note;
    try {
      const saved = await dataService.saveAnswer({
        id: myRow?.id,
        couple_id: couple.id,
        question_id: activeCard.questionId,
        question_text: `${activeCard.emoji} ${activeCard.topic}`,
        answer_text: encodeRateAnswer(score, noteToUse),
      });
      onAnswerSaved(saved, Boolean(myRow));
      setNoteDraft('');

      const isCommentUpdate = explicitNote !== undefined && Boolean(myRow);
      if (isCommentUpdate) {
        if (e) triggerSparkleBurst(e.clientX, e.clientY);
        showToast('Yorumun eklendi! 💬', 'romantic');
      } else if (partnerParsed.score !== null) {
        const diff = Math.abs(score - partnerParsed.score);
        if (diff <= 1) {
          triggerConfetti(2000);
          showToast(diff === 0 ? `TAM İSABET! İkiniz de ${score}/10! 🎯` : 'Neredeyse aynı puan! 💕', 'romantic');
        } else if (diff >= 6) {
          if (e) triggerSparkleBurst(e.clientX, e.clientY);
          showToast(`Tam zıt kutuplar! ${diff} puan fark 🔥😂`, 'info');
        } else {
          if (e) triggerSparkleBurst(e.clientX, e.clientY);
          showToast(`Puanın açıldı! ${partnerName}: ${partnerParsed.score}/10`, 'romantic');
        }
      } else {
        if (e) triggerSparkleBurst(e.clientX, e.clientY);
        showToast(`${score}/10 gizlice kaydedildi! ${partnerName} puanlayınca açılacak 👀`, 'romantic');
      }

      if (mode === 'supabase' && !myRow) {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} bir konuyu puanladı 🌡️`,
          body: `"${activeCard.emoji} ${activeCard.topic}" — sence kaç puan?`,
          tag: 'tahasude-rate',
        });
      }
    } catch {
      showToast('Puan kaydedilemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !user || !customTopic.trim() || saving) return;
    setSaving(true);
    try {
      const cleanTopic = customTopic.trim();
      const newQId = `rate-custom-${Date.now()}`;
      const saved = await dataService.saveAnswer({
        couple_id: couple.id,
        question_id: newQId,
        question_text: `✨ ${cleanTopic}`,
        answer_text: encodeRateAnswer(customScore, ''),
      });
      onAnswerSaved(saved, false);
      setCustomTopic('');
      setCustomScore(8);
      setComposerOpen(false);
      setCategory('custom');
      setCursor(0);
      setNoteDraft('');
      triggerConfetti(1600);
      showToast(`"${cleanTopic}" eklendi! Sıra sevgilinde 🌡️`, 'romantic');
      if (mode === 'supabase') {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} yeni bir puanlama konusu ekledi ✨`,
          body: `"${cleanTopic}" — 1'den 10'a kaç verirsin?`,
          tag: 'tahasude-rate',
        });
      }
    } catch {
      showToast('Konu eklenemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRandom = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerSparkleBurst(e.clientX, e.clientY);
    setNoteDraft('');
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
      setNoteDraft('');
      setHistoryOpen(false);
    }
  };

  const verdict = bothRated ? getVerdictBanner(scoreDiff, myParsed.score!) : null;
  const tahaPct = tahaPin.score !== null ? ((tahaPin.score - 1) / 9) * 100 : 0;
  const asudePct = asudePin.score !== null ? ((asudePin.score - 1) / 9) * 100 : 0;
  const gapLeft = Math.min(tahaPct, asudePct);
  const gapWidth = Math.abs(tahaPct - asudePct);

  return (
    <div className="space-y-4">
      {/* Header & Zevk Uyumu Dashboard */}
      <div className="glass-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
              <Flame className="h-5 w-5 text-blush-500 dark:text-blush-300" />
              1’den 10’a Puanla 🌡️
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {stats.bothCount > 0
                ? `${stats.bothCount} ortak puanlama · ${fullDeck.length} konu`
                : `${fullDeck.length} eğlenceli konu — gizlice puanla, zevk uyumunu gör!`}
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
              Konu Ekle
            </button>
          </div>
        </div>

        {/* 3-stat Strip when mutual ratings exist */}
        {stats.bothCount > 0 && (
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-gradient-to-br from-blush-50/90 to-lavender-50/90 px-2 py-2.5 dark:from-blush-500/15 dark:to-lavender-500/15">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-300">
                Zevk Uyumu
              </div>
              <div className="font-display text-xl font-bold text-stone-900 dark:text-white">
                %{stats.compatibilityPct}
              </div>
            </div>
            <div className="rounded-2xl bg-emerald-50/85 px-2 py-2.5 dark:bg-emerald-500/15">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-200">
                Tam İsabet 🎯
              </div>
              <div className="font-display text-xl font-bold text-stone-900 dark:text-white">
                {stats.exactOrClose}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (stats.maxDiffCard) jumpToCard(stats.maxDiffCard.questionId);
              }}
              className="rounded-2xl bg-rose-50/85 px-2 py-2.5 transition active:scale-95 dark:bg-rose-500/15"
              title={stats.maxDiffCard?.topic}
            >
              <div className="text-[10px] font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-200">
                En Zıtlık 🔥
              </div>
              <div className="font-display text-xl font-bold text-stone-900 dark:text-white">
                {stats.maxDiff} puan
              </div>
            </button>
          </div>
        )}

        {/* Category Filter Rail */}
        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {RATE_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategory(c.id);
                setCursor(0);
                setNoteDraft('');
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
                setNoteDraft('');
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
                setNoteDraft('');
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

      {/* Custom Topic Composer */}
      {composerOpen && (
        <form onSubmit={handleCreateCustom} className="glass-card animate-tab-enter space-y-3 p-4 sm:p-5">
          <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-white">
            Kendi Puanlama Konunu Ekle ✨
          </h3>
          <input
            type="text"
            required
            maxLength={100}
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="Konu (ör. Taha’nın şakaları, gece tost yemek...)"
            className="glass-input text-base sm:text-sm"
          />
          <div>
            <p className="mb-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">
              Senin puanın: <strong className="text-stone-800 dark:text-white">{customScore}/10</strong> ·{' '}
              {getMoodCaption(customScore)}
            </p>
            <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCustomScore(n)}
                  className={`h-9 rounded-xl text-xs font-bold transition active:scale-95 ${getScoreButtonColor(n, customScore === n)}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className="btn-primary px-4 py-2 text-xs">
              <Flame className="h-3.5 w-3.5" />
              Konuyu Ekle &amp; Puanla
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

      {/* Main Rating Stage */}
      <div className="glass-card space-y-5 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`pill-badge ${
              activeCard.isCustom
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                : 'bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200'
            }`}
          >
            {activeCard.isCustom
              ? 'Özel Konu ✨'
              : RATE_CATEGORIES.find((c) => c.id === activeCard.category)?.label || 'Konu'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setNoteDraft('');
                setCursor((c) => c - 1);
              }}
              className="btn-secondary p-2"
              aria-label="Önceki konu"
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
                setNoteDraft('');
                setCursor((c) => c + 1);
              }}
              className="btn-secondary p-2"
              aria-label="Sonraki konu"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Big Topic Display */}
        <div key={activeCard.questionId} className="animate-tab-enter space-y-2 py-1 text-center">
          <div className="text-4xl leading-none sm:text-5xl" aria-hidden="true">
            {activeCard.emoji}
          </div>
          <h3 className="font-display text-3xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-4xl">
            {activeCard.topic}
          </h3>
        </div>

        {/* Blind Lock Banner */}
        {myParsed.score === null && partnerParsed.score !== null && (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-amber-50/90 px-4 py-2.5 text-center text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
            <EyeOff className="h-4 w-4 shrink-0" />
            <span>{partnerName} puanını gizlice verdi 🔒 — kendi puanını seç, uyumu gör!</span>
          </div>
        )}

        {/* Dual Verdict Banner */}
        {verdict && (
          <div className={`animate-tab-enter rounded-2xl px-4 py-2.5 text-center text-sm font-semibold ${verdict.tone}`}>
            {verdict.text}
          </div>
        )}

        {/* Dual Comparison Spectrum Bar */}
        {bothRated && (
          <div className="animate-tab-enter space-y-2 rounded-3xl bg-white/75 p-4 ring-1 ring-stone-200/70 dark:bg-night-900/55 dark:ring-white/10">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-lavender-500 dark:text-lavender-200">
                Taha: {tahaPin.score}/10
              </span>
              <span className="text-stone-400">Fark: {scoreDiff}</span>
              <span className="text-blush-500 dark:text-blush-200">
                Asude: {asudePin.score}/10
              </span>
            </div>

            <div className="relative h-4 rounded-full bg-gradient-to-r from-sky-300 via-amber-200 to-rose-400 dark:from-sky-600/70 dark:via-amber-500/60 dark:to-rose-500/80">
              {/* Gap highlight between two pins */}
              {gapWidth > 0 && (
                <div
                  className="absolute top-0 h-4 rounded-full bg-white/45 ring-1 ring-white/80 dark:bg-white/25"
                  style={{ left: `${gapLeft}%`, width: `${gapWidth}%` }}
                />
              )}
              {/* Taha Pin */}
              <div
                className="absolute top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-lavender-500 text-[11px] font-bold text-white shadow-md ring-2 ring-white transition-transform"
                style={{ left: `${tahaPct}%`, zIndex: tahaPct <= asudePct ? 2 : 3 }}
                title={`Taha: ${tahaPin.score}/10`}
              >
                {tahaPin.score}
              </div>
              {/* Asude Pin */}
              <div
                className="absolute top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-blush-500 text-[11px] font-bold text-white shadow-md ring-2 ring-white transition-transform"
                style={{
                  left: `${asudePct}%`,
                  transform:
                    tahaPin.score === asudePin.score
                      ? 'translate(-50%, -85%)'
                      : 'translate(-50%, -50%)',
                  zIndex: 4,
                }}
                title={`Asude: ${asudePin.score}/10`}
              >
                {asudePin.score}
              </div>
            </div>

            <div className="flex justify-between text-[10px] font-medium text-stone-400">
              <span>1 · Asla</span>
              <span>5 · Nötr</span>
              <span>10 · Efsane</span>
            </div>
          </div>
        )}

        {/* Tactile 5x2 Score Grid */}
        <div className="space-y-2">
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
              const selected = myParsed.score === n;
              return (
                <button
                  key={n}
                  type="button"
                  disabled={saving}
                  onClick={(e) => handleRate(n, e)}
                  className={`flex h-12 items-center justify-center rounded-2xl text-base font-bold transition-transform duration-150 active:scale-95 ${getScoreButtonColor(n, selected)}`}
                >
                  {n}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 text-xs text-stone-500 dark:text-stone-400">
            <span className="whitespace-nowrap">
              {myParsed.score !== null ? (
                <>
                  Puanın:{' '}
                  <strong className="text-stone-800 dark:text-white">
                    {myParsed.score}/10 · {getMoodCaption(myParsed.score)}
                  </strong>
                </>
              ) : (
                'Bir puan seç (1–10)'
              )}
            </span>
            {myParsed.score !== null && partnerParsed.score === null && (
              <span className="whitespace-nowrap text-[11px] text-lavender-500 dark:text-lavender-300">
                {partnerName} bekleniyor 👀
              </span>
            )}
          </div>
        </div>

        {/* Partner & Own Comments */}
        {(myParsed.note || partnerParsed.note) && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {myParsed.note && (
              <div className="rounded-2xl bg-white/75 px-3.5 py-2.5 text-xs text-stone-700 dark:bg-white/5 dark:text-stone-200">
                <strong className="text-blush-500 dark:text-blush-300">{user?.display_name}:</strong>{' '}
                &ldquo;{myParsed.note}&rdquo;
              </div>
            )}
            {partnerParsed.note && (
              <div className="rounded-2xl bg-white/75 px-3.5 py-2.5 text-xs text-stone-700 dark:bg-white/5 dark:text-stone-200">
                <strong className="text-lavender-500 dark:text-lavender-300">{partnerName}:</strong>{' '}
                &ldquo;{partnerParsed.note}&rdquo;
              </div>
            )}
          </div>
        )}

        {/* Optional 1-line comment input */}
        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            maxLength={120}
            placeholder="İstersen tek cümle yorum ekle (ör. ananaslı pizza suçtur!)..."
            className="glass-input flex-1 py-2 text-base sm:text-sm"
          />
          {myParsed.score !== null && noteDraft.trim() && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleRate(myParsed.score!, undefined, noteDraft)}
              className="btn-primary shrink-0 px-3.5 py-2 text-xs"
            >
              Ekle
            </button>
          )}
        </div>
      </div>

      {/* Collapsible History */}
      {stats.playedCount > 0 && (
        <div className="glass-card p-4">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-semibold text-stone-600 dark:text-stone-300"
          >
            <span>Puanladığımız Konular ({stats.playedCount})</span>
            {historyOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {historyOpen && (
            <div className="animate-tab-enter mt-3 space-y-2 border-t border-stone-200/60 pt-3 dark:border-white/10">
              {fullDeck
                .filter((c) => byId.has(c.questionId))
                .map((c) => {
                  const rows = byId.get(c.questionId) || [];
                  const tRow = rows.find((r) => !isAsudeName(getMemberName(r.author_id, r.author_name)));
                  const aRow = rows.find((r) => isAsudeName(getMemberName(r.author_id, r.author_name)));
                  const tScore = parseRateAnswer(tRow?.answer_text || '').score;
                  const aScore = parseRateAnswer(aRow?.answer_text || '').score;
                  const both = tScore !== null && aScore !== null;
                  const diff = both ? Math.abs(tScore! - aScore!) : 0;
                  return (
                    <button
                      key={c.questionId}
                      type="button"
                      onClick={() => jumpToCard(c.questionId)}
                      className="flex w-full items-center justify-between gap-2 rounded-2xl bg-white/70 px-3.5 py-2.5 text-left text-xs transition hover:bg-white dark:bg-white/5 dark:hover:bg-white/10"
                    >
                      <span className="truncate font-medium text-stone-700 dark:text-stone-200">
                        {c.emoji} {c.topic}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          both
                            ? diff <= 1
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200'
                              : diff >= 6
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200'
                                : 'bg-lavender-100 text-lavender-600 dark:bg-lavender-500/20 dark:text-lavender-200'
                            : 'bg-stone-100 text-stone-500 dark:bg-white/10 dark:text-stone-300'
                        }`}
                      >
                        {both
                          ? `Taha ${tScore} · Asude ${aScore}`
                          : tScore !== null
                            ? `Taha ${tScore}`
                            : `Asude ${aScore}`}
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
