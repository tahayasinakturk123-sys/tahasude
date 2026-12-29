import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dices,
  EyeOff,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  TEN_BUT_CATEGORIES,
  TEN_BUT_SCENARIOS,
  type TenButCategory,
} from '../lib/extraGamesData';
import { triggerConfetti, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import type { QuestionAnswer } from '../types';

interface TenButTabProps {
  answers: QuestionAnswer[];
  onAnswerSaved: (saved: QuestionAnswer, wasEdit: boolean) => void;
}

interface TenButCard {
  questionId: string;
  startScore: number;
  butText: string;
  category: 'funny' | 'love' | 'texting' | 'habits' | 'drama' | 'boost' | 'custom';
  isCustom: boolean;
}

function parseAnswer(raw: string): { score: number | null; note: string } {
  if (!raw) return { score: null, note: '' };
  const idx = raw.indexOf('::');
  const head = (idx === -1 ? raw : raw.slice(0, idx)).trim();
  const note = idx === -1 ? '' : raw.slice(idx + 2).trim();
  const num = Number(head);
  if (Number.isInteger(num) && num >= 0 && num <= 10) return { score: num, note };
  return { score: null, note: '' };
}

function encodeAnswer(score: number, note: string): string {
  const clean = note.trim().slice(0, 140);
  return clean ? `${score}::${clean}` : String(score);
}

function parseCustomQuestionText(raw: string): { startScore: number; butText: string } {
  const match = /^\[(\d+)\/10\]\s*(.*)$/.exec(raw || '');
  if (match) {
    return { startScore: Math.max(0, Math.min(10, Number(match[1]))), butText: match[2].trim() };
  }
  return { startScore: 10, butText: (raw || '').trim() };
}

function scoreTone(n: number, selected: boolean): string {
  if (n <= 2) {
    return selected
      ? 'bg-rose-600 text-white ring-2 ring-rose-300 shadow-md'
      : 'bg-rose-50/90 text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-400/20';
  }
  if (n <= 4) {
    return selected
      ? 'bg-orange-500 text-white ring-2 ring-orange-300 shadow-md'
      : 'bg-orange-50/90 text-orange-700 ring-1 ring-orange-200/80 dark:bg-orange-500/15 dark:text-orange-200 dark:ring-orange-400/20';
  }
  if (n <= 6) {
    return selected
      ? 'bg-amber-500 text-white ring-2 ring-amber-300 shadow-md'
      : 'bg-amber-50/90 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/20';
  }
  if (n <= 8) {
    return selected
      ? 'bg-lavender-500 text-white ring-2 ring-lavender-300 shadow-md'
      : 'bg-lavender-50/90 text-lavender-700 ring-1 ring-lavender-200/80 dark:bg-lavender-500/15 dark:text-lavender-200 dark:ring-lavender-400/20';
  }
  return selected
    ? 'bg-gradient-to-br from-emerald-500 to-teal-500 text-white ring-2 ring-emerald-300 shadow-md'
    : 'bg-emerald-50/90 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/20';
}

function deltaBadge(startScore: number, finalScore: number): string {
  const diff = finalScore - startScore;
  if (diff === 0) return 'Değişmedi 👑';
  if (diff > 0) return `+${diff} yükseldi 📈`;
  return `${diff} düştü 📉`;
}

function isAsudeName(name: string): boolean {
  return name.trim().toLocaleLowerCase('tr-TR') === 'asude';
}

export const TenButTab: React.FC<TenButTabProps> = ({ answers, onAnswerSaved }) => {
  const { couple, user, members, mode, getMemberName, showToast } = useUniverse();

  const [category, setCategory] = useState<TenButCategory>('all');
  const [cursor, setCursor] = useState(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [composerOpen, setComposerOpen] = useState(false);
  const [customStart, setCustomStart] = useState<number>(10);
  const [customBut, setCustomBut] = useState('');
  const [customMyScore, setCustomMyScore] = useState<number>(7);

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return isAsudeName(user?.display_name || '') ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  const tenButAnswers = useMemo(
    () => answers.filter((a) => a.question_id.startsWith('tenbut-')),
    [answers],
  );

  const byId = useMemo(() => {
    const map = new Map<string, QuestionAnswer[]>();
    for (const a of tenButAnswers) {
      const list = map.get(a.question_id) || [];
      list.push(a);
      map.set(a.question_id, list);
    }
    return map;
  }, [tenButAnswers]);

  const fullDeck = useMemo<TenButCard[]>(() => {
    const builtIn: TenButCard[] = TEN_BUT_SCENARIOS.map((s) => ({
      questionId: `tenbut-${s.id}`,
      startScore: s.startScore,
      butText: s.butText,
      category: s.category,
      isCustom: false,
    }));
    const custom: TenButCard[] = [];
    const seen = new Set<string>();
    for (const a of tenButAnswers) {
      if (!a.question_id.startsWith('tenbut-custom-') || seen.has(a.question_id)) continue;
      seen.add(a.question_id);
      const { startScore, butText } = parseCustomQuestionText(a.question_text);
      custom.push({
        questionId: a.question_id,
        startScore,
        butText,
        category: 'custom',
        isCustom: true,
      });
    }
    custom.sort((a, b) => b.questionId.localeCompare(a.questionId));
    return [...custom, ...builtIn];
  }, [tenButAnswers]);

  const stats = useMemo(() => {
    let tahaSum = 0;
    let tahaCount = 0;
    let asudeSum = 0;
    let asudeCount = 0;
    let bothCount = 0;
    let waitingCount = 0;
    const waitingIds = new Set<string>();
    let playedCount = 0;

    for (const card of fullDeck) {
      const rows = byId.get(card.questionId) || [];
      if (!rows.length) continue;
      playedCount += 1;

      for (const r of rows) {
        const s = parseAnswer(r.answer_text).score;
        if (s === null) continue;
        if (isAsudeName(getMemberName(r.author_id, r.author_name))) {
          asudeSum += s;
          asudeCount += 1;
        } else {
          tahaSum += s;
          tahaCount += 1;
        }
      }

      const my = rows.find((r) => r.author_id === user?.id);
      const partner = rows.find((r) => r.author_id !== user?.id);
      const ms = parseAnswer(my?.answer_text || '').score;
      const ps = parseAnswer(partner?.answer_text || '').score;
      if (ps !== null && ms === null) {
        waitingCount += 1;
        waitingIds.add(card.questionId);
      }
      if (ms !== null && ps !== null) bothCount += 1;
    }

    return {
      tahaAvg: tahaCount ? (tahaSum / tahaCount).toFixed(1) : '—',
      asudeAvg: asudeCount ? (asudeSum / asudeCount).toFixed(1) : '—',
      bothCount,
      waitingCount,
      waitingIds,
      playedCount,
      customCount: fullDeck.filter((c) => c.isCustom).length,
    };
  }, [fullDeck, byId, user?.id, getMemberName]);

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
  const myParsed = parseAnswer(myRow?.answer_text || '');
  const partnerParsed = parseAnswer(partnerRow?.answer_text || '');
  const bothRated = myParsed.score !== null && partnerParsed.score !== null;
  const diff = bothRated ? Math.abs(myParsed.score! - partnerParsed.score!) : 0;

  const tahaScore = isAsudeName(user?.display_name || '') ? partnerParsed.score : myParsed.score;
  const asudeScore = isAsudeName(user?.display_name || '') ? myParsed.score : partnerParsed.score;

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
        question_text: `[${activeCard.startScore}/10] ${activeCard.butText}`,
        answer_text: encodeAnswer(score, noteToUse),
      });
      onAnswerSaved(saved, Boolean(myRow));
      setNoteDraft('');
      const isNoteOnly = explicitNote !== undefined && Boolean(myRow);
      if (isNoteOnly) {
        showToast('Yorumun eklendi! 💬', 'romantic');
      } else if (partnerParsed.score !== null) {
        const d = Math.abs(score - partnerParsed.score);
        if (d <= 1) {
          triggerConfetti(2000);
          showToast(d === 0 ? `Birebir aynı! İkiniz de ${score}/10! 🎯` : 'Neredeyse aynı puan! 💕', 'romantic');
        } else {
          if (e) triggerSparkleBurst(e.clientX, e.clientY);
          showToast(`Fark ${d} puan! Kim daha affedici? 😂`, 'info');
        }
      } else {
        if (e) triggerSparkleBurst(e.clientX, e.clientY);
        showToast(`${score}/10 gizlice kaydedildi! ${partnerName} bekleniyor 👀`, 'romantic');
      }

      if (mode === 'supabase' && !myRow) {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} "O ${activeCard.startScore}/10 ama..." oynadı 💅`,
          body: `"ama ${activeCard.butText.slice(0, 65)}"`,
          tag: 'tahasude-tenbut',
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
    if (!couple || !user || !customBut.trim() || saving) return;
    setSaving(true);
    try {
      const qId = `tenbut-custom-${Date.now()}`;
      const cleanBut = customBut.trim().replace(/^ama\s+/i, '');
      const saved = await dataService.saveAnswer({
        couple_id: couple.id,
        question_id: qId,
        question_text: `[${customStart}/10] ${cleanBut}`,
        answer_text: encodeAnswer(customMyScore, ''),
      });
      onAnswerSaved(saved, false);
      setCustomBut('');
      setCustomStart(10);
      setCustomMyScore(7);
      setComposerOpen(false);
      setCategory('custom');
      setCursor(0);
      showToast('Özel kart eklendi! Sıra sevgilinde ✨', 'romantic');
      if (mode === 'supabase') {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} yeni bir "10/10 ama..." ekledi 💅`,
          body: `"O ${customStart}/10 ama ${cleanBut.slice(0, 60)}"`,
          tag: 'tahasude-tenbut',
        });
      }
    } catch {
      showToast('Kart eklenemedi.', 'error');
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

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
              <Sparkles className="h-5 w-5 text-blush-500 dark:text-blush-300" />
              O 10/10 ama... 💅
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {stats.bothCount > 0
                ? `${stats.bothCount} kart açıldı · Bakalım kim daha affedici!`
                : `${fullDeck.length} kart — yeni puanı 0’dan 10’a sen belirle!`}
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
              Kart
            </button>
          </div>
        </div>

        {/* Forgiveness Average Meter */}
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl bg-lavender-50/85 px-3 py-2 dark:bg-lavender-500/15">
            <div className="text-[11px] font-semibold text-lavender-500 dark:text-lavender-200">Taha Ort.</div>
            <div className="font-display text-lg font-bold text-stone-900 dark:text-white">
              {stats.tahaAvg === '—' ? '—' : `${stats.tahaAvg} / 10`}
            </div>
          </div>
          <div className="rounded-2xl bg-blush-50/85 px-3 py-2 dark:bg-blush-500/15">
            <div className="text-[11px] font-semibold text-blush-500 dark:text-blush-200">Asude Ort.</div>
            <div className="font-display text-lg font-bold text-stone-900 dark:text-white">
              {stats.asudeAvg === '—' ? '—' : `${stats.asudeAvg} / 10`}
            </div>
          </div>
        </div>

        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {TEN_BUT_CATEGORIES.map((c) => (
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
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                category === 'custom'
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-200'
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
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                category === 'waiting'
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-200'
              }`}
            >
              Bekleyenler 👀 ({stats.waitingCount})
            </button>
          )}
        </div>
      </div>

      {composerOpen && (
        <form onSubmit={handleCreateCustom} className="glass-card animate-tab-enter space-y-3 p-4 sm:p-5">
          <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-white">
            Kendi “O .../10 ama...” Kartını Ekle ✨
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-stone-500">Başlangıç puanı:</span>
            {[4, 5, 6, 7, 10].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setCustomStart(s)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  customStart === s
                    ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white'
                    : 'bg-white/80 text-stone-600 dark:bg-white/10 dark:text-stone-300'
                }`}
              >
                {s}/10
              </button>
            ))}
          </div>
          <input
            type="text"
            required
            maxLength={140}
            value={customBut}
            onChange={(e) => setCustomBut(e.target.value)}
            placeholder="ama... (ör. her sabah kahveni hazırlar)"
            className="glass-input text-base sm:text-sm"
          />
          <div>
            <p className="mb-1 text-xs text-stone-500">Senin yeni puanın: <strong>{customMyScore}/10</strong></p>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCustomMyScore(n)}
                  className={`h-8 rounded-xl text-xs font-bold transition active:scale-95 ${scoreTone(n, customMyScore === n)}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary px-4 py-2 text-xs">
              Ekle &amp; Puanla
            </button>
            <button type="button" onClick={() => setComposerOpen(false)} className="btn-secondary px-4 py-2 text-xs">
              Vazgeç
            </button>
          </div>
        </form>
      )}

      {/* Main Stage */}
      <div className="glass-card space-y-5 p-5 sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
            {activeCard.isCustom
              ? 'Özel Kart ✨'
              : TEN_BUT_CATEGORIES.find((c) => c.id === activeCard.category)?.label || 'Kart'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setNoteDraft('');
                setCursor((c) => c - 1);
              }}
              className="btn-secondary p-2"
              aria-label="Önceki kart"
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
              aria-label="Sonraki kart"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Big Starting Score + AMA... Prompt */}
        <div key={activeCard.questionId} className="animate-tab-enter space-y-2 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blush-100 to-lavender-100 px-4 py-1 text-sm font-bold text-stone-800 dark:from-blush-500/25 dark:to-lavender-500/25 dark:text-white">
            <span>O {activeCard.startScore}/10</span>
            <span className="text-blush-500 dark:text-blush-300">AMA...</span>
          </div>
          <h3 className="font-display text-3xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-4xl">
            {activeCard.butText}
          </h3>
        </div>

        {myParsed.score === null && partnerParsed.score !== null && (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-amber-50/90 px-4 py-2.5 text-center text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
            <EyeOff className="h-4 w-4 shrink-0" />
            <span>{partnerName} puanını gizlice verdi — kendi puanını seç, farkı gör!</span>
          </div>
        )}

        {bothRated && (
          <div className="animate-tab-enter space-y-2 rounded-3xl bg-white/75 p-4 ring-1 ring-stone-200/70 dark:bg-night-900/55 dark:ring-white/10">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-lavender-500">Taha: {tahaScore}/10</span>
              <span className="text-stone-400">
                {diff === 0 ? 'Birebir Aynı! 🎯' : `Fark: ${diff} puan`}
              </span>
              <span className="text-blush-500">Asude: {asudeScore}/10</span>
            </div>
            <div className="relative h-3.5 rounded-full bg-gradient-to-r from-rose-300 via-amber-200 to-emerald-400">
              <div
                className="absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-lavender-500 text-[10px] font-bold text-white ring-2 ring-white"
                style={{ left: `${(tahaScore! / 10) * 100}%` }}
              >
                {tahaScore}
              </div>
              <div
                className="absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-blush-500 text-[10px] font-bold text-white ring-2 ring-white"
                style={{
                  left: `${(asudeScore! / 10) * 100}%`,
                  transform:
                    tahaScore === asudeScore
                      ? 'translate(-50%, -88%)'
                      : 'translate(-50%, -50%)',
                }}
              >
                {asudeScore}
              </div>
            </div>
          </div>
        )}

        {/* 0..10 Tactile Grid */}
        <div className="space-y-2">
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button
                key={n}
                type="button"
                disabled={saving}
                onClick={(e) => handleRate(n, e)}
                className={`flex h-11 items-center justify-center rounded-2xl text-sm font-bold transition-transform active:scale-95 ${scoreTone(
                  n,
                  myParsed.score === n,
                )}`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 text-xs text-stone-500 dark:text-stone-400">
            <span className="whitespace-nowrap">
              {myParsed.score !== null ? (
                <>
                  Puanın: <strong className="text-stone-800 dark:text-white">{myParsed.score}/10</strong> ·{' '}
                  {deltaBadge(activeCard.startScore, myParsed.score)}
                </>
              ) : (
                'Yeni puanını seç (0–10)'
              )}
            </span>
            {myParsed.score !== null && partnerParsed.score === null && (
              <span className="whitespace-nowrap text-[11px] text-lavender-500 dark:text-lavender-300">
                {partnerName} bekleniyor 👀
              </span>
            )}
          </div>
        </div>

        {(myParsed.note || partnerParsed.note) && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {myParsed.note && (
              <div className="rounded-2xl bg-white/75 px-3.5 py-2.5 text-xs text-stone-700 dark:bg-white/5 dark:text-stone-200">
                <strong className="text-blush-500">{user?.display_name}:</strong> “{myParsed.note}”
              </div>
            )}
            {partnerParsed.note && (
              <div className="rounded-2xl bg-white/75 px-3.5 py-2.5 text-xs text-stone-700 dark:bg-white/5 dark:text-stone-200">
                <strong className="text-lavender-500">{partnerName}:</strong> “{partnerParsed.note}”
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            maxLength={140}
            placeholder="Neden bu puanı verdin? Kısa yorum yaz..."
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

      {stats.playedCount > 0 && (
        <div className="glass-card p-4">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-semibold text-stone-600 dark:text-stone-300"
          >
            <span>Puanladığımız Kartlar ({stats.playedCount})</span>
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
                  const ts = parseAnswer(tRow?.answer_text || '').score;
                  const as = parseAnswer(aRow?.answer_text || '').score;
                  return (
                    <button
                      key={c.questionId}
                      type="button"
                      onClick={() => {
                        setCategory('all');
                        const idx = fullDeck.findIndex((x) => x.questionId === c.questionId);
                        if (idx !== -1) setCursor(idx);
                        setHistoryOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-2xl bg-white/70 px-3.5 py-2.5 text-left text-xs transition hover:bg-white dark:bg-white/5"
                    >
                      <span className="truncate font-medium text-stone-700 dark:text-stone-200">
                        {c.startScore}/10 ama {c.butText}
                      </span>
                      <span className="shrink-0 text-[11px] font-semibold">
                        {ts !== null ? `T:${ts}` : '—'} · {as !== null ? `A:${as}` : '—'}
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
