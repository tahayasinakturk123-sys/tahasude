import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dices,
  EyeOff,
  Flag,
  Plus,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  FLAG_CATEGORIES,
  FLAG_SCENARIOS,
  type FlagCategory,
  type FlagVerdict,
} from '../lib/extraGamesData';
import { triggerConfetti, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import type { QuestionAnswer } from '../types';

interface FlagsGameTabProps {
  answers: QuestionAnswer[];
  onAnswerSaved: (saved: QuestionAnswer, wasEdit: boolean) => void;
}

interface FlagCard {
  questionId: string;
  text: string;
  category: 'date' | 'texting' | 'couple' | 'social' | 'funny' | 'custom';
  isCustom: boolean;
}

const VERDICT_META: Record<FlagVerdict, { label: string; emoji: string; badge: string; btn: string }> = {
  green: {
    label: 'Yeşil',
    emoji: '🟢',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
    btn: 'from-emerald-50 to-teal-50 text-emerald-800 dark:from-emerald-500/20 dark:to-teal-500/15 dark:text-emerald-100',
  },
  yellow: {
    label: 'Sarı',
    emoji: '🟡',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
    btn: 'from-amber-50 to-yellow-50 text-amber-900 dark:from-amber-500/20 dark:to-yellow-500/15 dark:text-amber-100',
  },
  red: {
    label: 'Kırmızı',
    emoji: '🚩',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200',
    btn: 'from-rose-50 to-red-50 text-rose-800 dark:from-rose-500/20 dark:to-red-500/15 dark:text-rose-100',
  },
};

function parseFlagAnswer(raw: string): { verdict: FlagVerdict | null; note: string } {
  if (!raw) return { verdict: null, note: '' };
  const idx = raw.indexOf('::');
  const head = (idx === -1 ? raw : raw.slice(0, idx)).trim().toLowerCase();
  const note = idx === -1 ? '' : raw.slice(idx + 2).trim();
  if (head === 'green' || head === 'yellow' || head === 'red') {
    return { verdict: head, note };
  }
  return { verdict: null, note: '' };
}

function encodeFlagAnswer(verdict: FlagVerdict, note: string): string {
  const clean = note.trim().slice(0, 140);
  return clean ? `${verdict}::${clean}` : verdict;
}

function isAsudeName(name: string): boolean {
  return name.trim().toLocaleLowerCase('tr-TR') === 'asude';
}

export const FlagsGameTab: React.FC<FlagsGameTabProps> = ({ answers, onAnswerSaved }) => {
  const { couple, user, members, mode, getMemberName, showToast } = useUniverse();

  const [category, setCategory] = useState<FlagCategory>('all');
  const [cursor, setCursor] = useState(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [composerOpen, setComposerOpen] = useState(false);
  const [customScenario, setCustomScenario] = useState('');
  const [customVerdict, setCustomVerdict] = useState<FlagVerdict>('yellow');

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return isAsudeName(user?.display_name || '') ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  const flagAnswers = useMemo(() => answers.filter((a) => a.question_id.startsWith('flag-')), [answers]);

  const byId = useMemo(() => {
    const map = new Map<string, QuestionAnswer[]>();
    for (const a of flagAnswers) {
      const list = map.get(a.question_id) || [];
      list.push(a);
      map.set(a.question_id, list);
    }
    return map;
  }, [flagAnswers]);

  const fullDeck = useMemo<FlagCard[]>(() => {
    const builtIn: FlagCard[] = FLAG_SCENARIOS.map((s) => ({
      questionId: `flag-${s.id}`,
      text: s.text,
      category: s.category,
      isCustom: false,
    }));
    const custom: FlagCard[] = [];
    const seen = new Set<string>();
    for (const a of flagAnswers) {
      if (!a.question_id.startsWith('flag-custom-') || seen.has(a.question_id)) continue;
      seen.add(a.question_id);
      custom.push({
        questionId: a.question_id,
        text: a.question_text,
        category: 'custom',
        isCustom: true,
      });
    }
    custom.sort((a, b) => b.questionId.localeCompare(a.questionId));
    return [...custom, ...builtIn];
  }, [flagAnswers]);

  const stats = useMemo(() => {
    let tahaRed = 0;
    let asudeRed = 0;
    let bothCount = 0;
    let agreeCount = 0;
    let waitingCount = 0;
    const waitingIds = new Set<string>();
    let playedCount = 0;

    for (const card of fullDeck) {
      const rows = byId.get(card.questionId) || [];
      if (!rows.length) continue;
      playedCount += 1;
      for (const r of rows) {
        const p = parseFlagAnswer(r.answer_text);
        if (p.verdict === 'red') {
          if (isAsudeName(getMemberName(r.author_id, r.author_name))) asudeRed += 1;
          else tahaRed += 1;
        }
      }
      const my = rows.find((r) => r.author_id === user?.id);
      const partner = rows.find((r) => r.author_id !== user?.id);
      const mv = parseFlagAnswer(my?.answer_text || '').verdict;
      const pv = parseFlagAnswer(partner?.answer_text || '').verdict;
      if (pv && !mv) {
        waitingCount += 1;
        waitingIds.add(card.questionId);
      }
      if (mv && pv) {
        bothCount += 1;
        if (mv === pv) agreeCount += 1;
      }
    }

    return {
      tahaRed,
      asudeRed,
      bothCount,
      agreePct: bothCount > 0 ? Math.round((agreeCount / bothCount) * 100) : 0,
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
  const myParsed = parseFlagAnswer(myRow?.answer_text || '');
  const partnerParsed = parseFlagAnswer(partnerRow?.answer_text || '');
  const bothVoted = Boolean(myParsed.verdict && partnerParsed.verdict);
  const agreed = bothVoted && myParsed.verdict === partnerParsed.verdict;

  const handleVote = async (
    verdict: FlagVerdict,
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
        question_text: activeCard.text,
        answer_text: encodeFlagAnswer(verdict, noteToUse),
      });
      onAnswerSaved(saved, Boolean(myRow));
      setNoteDraft('');
      const isNoteUpdate = explicitNote !== undefined && Boolean(myRow);
      if (isNoteUpdate) {
        showToast('Savunman eklendi! 💬', 'romantic');
      } else if (partnerParsed.verdict) {
        if (partnerParsed.verdict === verdict) {
          triggerConfetti(1900);
          showToast(`Aynı bayrak! ${VERDICT_META[verdict].emoji} ${VERDICT_META[verdict].label} 🎉`, 'romantic');
        } else {
          if (e) triggerSparkleBurst(e.clientX, e.clientY);
          showToast('Farklı bayraklar kalktı! Mahkeme başladı ⚖️', 'info');
        }
      } else {
        if (e) triggerSparkleBurst(e.clientX, e.clientY);
        showToast(`${VERDICT_META[verdict].emoji} Gizli kararın kaydedildi!`, 'romantic');
      }

      if (mode === 'supabase' && !myRow) {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} bayrak kaldırdı 🚩`,
          body: `"${activeCard.text.slice(0, 70)}"`,
          tag: 'tahasude-flag',
        });
      }
    } catch {
      showToast('Karar kaydedilemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !user || !customScenario.trim() || saving) return;
    setSaving(true);
    try {
      const qId = `flag-custom-${Date.now()}`;
      const saved = await dataService.saveAnswer({
        couple_id: couple.id,
        question_id: qId,
        question_text: customScenario.trim(),
        answer_text: encodeFlagAnswer(customVerdict, ''),
      });
      onAnswerSaved(saved, false);
      setCustomScenario('');
      setCustomVerdict('yellow');
      setComposerOpen(false);
      setCategory('custom');
      setCursor(0);
      showToast('Senaryo eklendi! Bakalım sevgilin hangi bayrağı kaldıracak 🚩', 'romantic');
      if (mode === 'supabase') {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} yeni bir bayrak senaryosu ekledi 🚩`,
          body: `"${saved.question_text.slice(0, 70)}"`,
          tag: 'tahasude-flag',
        });
      }
    } catch {
      showToast('Senaryo eklenemedi.', 'error');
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
              <Flag className="h-5 w-5 text-blush-500 dark:text-blush-300" />
              Bayrak Mahkemesi 🚩
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {stats.bothCount > 0
                ? `${stats.bothCount} karar açıldı · %${stats.agreePct} aynı bayrak`
                : `${fullDeck.length} senaryo — Yeşil, Sarı yoksa Kırmızı mı?`}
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
              Senaryo
            </button>
          </div>
        </div>

        {/* Strictness Meter */}
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl bg-lavender-50/85 px-3 py-2 dark:bg-lavender-500/15">
            <div className="text-[11px] font-semibold text-lavender-500 dark:text-lavender-200">Taha</div>
            <div className="font-display text-lg font-bold text-stone-900 dark:text-white">
              🚩 {stats.tahaRed} kırmızı
            </div>
          </div>
          <div className="rounded-2xl bg-blush-50/85 px-3 py-2 dark:bg-blush-500/15">
            <div className="text-[11px] font-semibold text-blush-500 dark:text-blush-200">Asude</div>
            <div className="font-display text-lg font-bold text-stone-900 dark:text-white">
              🚩 {stats.asudeRed} kırmızı
            </div>
          </div>
        </div>

        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {FLAG_CATEGORIES.map((c) => (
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
            Kendi Senaryonu Ekle ✨
          </h3>
          <input
            type="text"
            required
            maxLength={140}
            value={customScenario}
            onChange={(e) => setCustomScenario(e.target.value)}
            placeholder="Senaryo (ör. ilk buluşmada hesabı hiç sormaması...)"
            className="glass-input text-base sm:text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            {(['green', 'yellow', 'red'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCustomVerdict(v)}
                className={`rounded-2xl bg-gradient-to-br py-2 text-xs font-bold transition ${VERDICT_META[v].btn} ${
                  customVerdict === v ? 'ring-2 ring-stone-700 dark:ring-white' : 'opacity-70'
                }`}
              >
                {VERDICT_META[v].emoji} {VERDICT_META[v].label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary px-4 py-2 text-xs">
              Ekle &amp; Karar Ver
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
              ? 'Özel Senaryo ✨'
              : FLAG_CATEGORIES.find((c) => c.id === activeCard.category)?.label || 'Senaryo'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setNoteDraft('');
                setCursor((c) => c - 1);
              }}
              className="btn-secondary p-2"
              aria-label="Önceki senaryo"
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
              aria-label="Sonraki senaryo"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <h3
          key={activeCard.questionId}
          className="animate-tab-enter text-center font-display text-3xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-4xl"
        >
          “{activeCard.text}”
        </h3>

        {!myParsed.verdict && partnerParsed.verdict && (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-amber-50/90 px-4 py-2.5 text-center text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
            <EyeOff className="h-4 w-4 shrink-0" />
            <span>{partnerName} bayrağını gizlice kaldırdı — görmek için önce sen seç!</span>
          </div>
        )}

        {bothVoted && (
          <div
            className={`animate-tab-enter rounded-2xl px-4 py-2.5 text-center text-sm font-semibold ${
              agreed
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200'
                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200'
            }`}
          >
            {agreed
              ? `🎉 İkiniz de ${VERDICT_META[myParsed.verdict!].emoji} ${VERDICT_META[myParsed.verdict!].label} Bayrak dediniz!`
              : `⚖️ Sen ${VERDICT_META[myParsed.verdict!].emoji}, ${partnerName} ${VERDICT_META[partnerParsed.verdict!].emoji} kaldırdı!`}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {(['green', 'yellow', 'red'] as const).map((v) => {
            const meta = VERDICT_META[v];
            const iPicked = myParsed.verdict === v;
            const partnerPicked = bothVoted && partnerParsed.verdict === v;
            return (
              <button
                key={v}
                type="button"
                disabled={saving}
                onClick={(e) => handleVote(v, e)}
                className={`flex min-h-[104px] flex-col items-center justify-center gap-1.5 rounded-3xl bg-gradient-to-br p-3 text-center transition-transform active:scale-95 ${meta.btn} ${
                  iPicked
                    ? 'ring-2 ring-stone-800 shadow-md dark:ring-white'
                    : 'ring-1 ring-stone-200/70 dark:ring-white/10'
                }`}
              >
                <span className="text-2xl leading-none">{meta.emoji}</span>
                <span className="text-xs font-bold">{meta.label}</span>
                <div className="flex flex-wrap justify-center gap-1">
                  {iPicked && (
                    <span className="rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-bold text-stone-700">
                      ✓ Sen
                    </span>
                  )}
                  {partnerPicked && (
                    <span className="rounded-full bg-stone-900/80 px-2 py-0.5 text-[9px] font-bold text-white">
                      {partnerName}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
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
            placeholder="Kısa mahkeme notu / savunma ekle..."
            className="glass-input flex-1 py-2 text-base sm:text-sm"
          />
          {myParsed.verdict && noteDraft.trim() && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleVote(myParsed.verdict!, undefined, noteDraft)}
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
            <span>Mahkeme Geçmişi ({stats.playedCount})</span>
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
                  const tv = parseFlagAnswer(tRow?.answer_text || '').verdict;
                  const av = parseFlagAnswer(aRow?.answer_text || '').verdict;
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
                      <span className="truncate font-medium text-stone-700 dark:text-stone-200">{c.text}</span>
                      <span className="shrink-0 text-[11px] font-semibold">
                        {tv ? VERDICT_META[tv].emoji : '⬜'} · {av ? VERDICT_META[av].emoji : '⬜'}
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
