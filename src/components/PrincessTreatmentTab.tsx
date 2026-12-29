import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crown,
  Dices,
  EyeOff,
  Plus,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  PRINCESS_CATEGORIES,
  PRINCESS_SCENARIOS,
  type PrincessCategory,
  type PrincessChoice,
} from '../lib/extraGamesData';
import { triggerConfetti, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import type { QuestionAnswer } from '../types';

interface PrincessTreatmentTabProps {
  answers: QuestionAnswer[];
  onAnswerSaved: (saved: QuestionAnswer, wasEdit: boolean) => void;
}

interface PrincessCard {
  questionId: string;
  text: string;
  category: 'date' | 'care' | 'romantic' | 'communication' | 'digital' | 'debated' | 'custom';
  isCustom: boolean;
}

const CHOICE_META: Record<
  PrincessChoice,
  { label: string; shortLabel: string; emoji: string; btn: string }
> = {
  bare: {
    label: 'Olması Gereken',
    shortLabel: 'Olması Gereken',
    emoji: '✅',
    btn: 'from-lavender-50 to-slate-50 text-stone-900 dark:from-lavender-500/20 dark:to-slate-500/15 dark:text-white',
  },
  princess: {
    label: 'Prenses Muamelesi',
    shortLabel: 'Prenses',
    emoji: '👑',
    btn: 'from-blush-50 to-amber-50 text-stone-900 dark:from-blush-500/25 dark:to-amber-500/15 dark:text-white',
  },
};

function parseAnswer(raw: string): { choice: PrincessChoice | null; note: string } {
  if (!raw) return { choice: null, note: '' };
  const idx = raw.indexOf('::');
  const head = (idx === -1 ? raw : raw.slice(0, idx)).trim().toLowerCase();
  const note = idx === -1 ? '' : raw.slice(idx + 2).trim();
  if (head === 'bare' || head === 'princess') return { choice: head, note };
  return { choice: null, note: '' };
}

function encodeAnswer(choice: PrincessChoice, note: string): string {
  const clean = note.trim().slice(0, 140);
  return clean ? `${choice}::${clean}` : choice;
}

function isAsudeName(name: string): boolean {
  return name.trim().toLocaleLowerCase('tr-TR') === 'asude';
}

export const PrincessTreatmentTab: React.FC<PrincessTreatmentTabProps> = ({
  answers,
  onAnswerSaved,
}) => {
  const { couple, user, members, mode, getMemberName, showToast } = useUniverse();

  const [category, setCategory] = useState<PrincessCategory>('all');
  const [cursor, setCursor] = useState(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [composerOpen, setComposerOpen] = useState(false);
  const [customText, setCustomText] = useState('');
  const [customChoice, setCustomChoice] = useState<PrincessChoice>('princess');

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return isAsudeName(user?.display_name || '') ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  const princessAnswers = useMemo(
    () => answers.filter((a) => a.question_id.startsWith('princess-')),
    [answers],
  );

  const byId = useMemo(() => {
    const map = new Map<string, QuestionAnswer[]>();
    for (const a of princessAnswers) {
      const list = map.get(a.question_id) || [];
      list.push(a);
      map.set(a.question_id, list);
    }
    return map;
  }, [princessAnswers]);

  const fullDeck = useMemo<PrincessCard[]>(() => {
    const builtIn: PrincessCard[] = PRINCESS_SCENARIOS.map((s) => ({
      questionId: `princess-${s.id}`,
      text: s.text,
      category: s.category,
      isCustom: false,
    }));
    const custom: PrincessCard[] = [];
    const seen = new Set<string>();
    for (const a of princessAnswers) {
      if (!a.question_id.startsWith('princess-custom-') || seen.has(a.question_id)) continue;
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
  }, [princessAnswers]);

  const stats = useMemo(() => {
    let tahaBare = 0;
    let tahaPrincess = 0;
    let asudeBare = 0;
    let asudePrincess = 0;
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
        const p = parseAnswer(r.answer_text);
        if (!p.choice) continue;
        const asude = isAsudeName(getMemberName(r.author_id, r.author_name));
        if (asude) {
          if (p.choice === 'bare') asudeBare += 1;
          else asudePrincess += 1;
        } else {
          if (p.choice === 'bare') tahaBare += 1;
          else tahaPrincess += 1;
        }
      }

      const my = rows.find((r) => r.author_id === user?.id);
      const partner = rows.find((r) => r.author_id !== user?.id);
      const mc = parseAnswer(my?.answer_text || '').choice;
      const pc = parseAnswer(partner?.answer_text || '').choice;
      if (pc && !mc) {
        waitingCount += 1;
        waitingIds.add(card.questionId);
      }
      if (mc && pc) {
        bothCount += 1;
        if (mc === pc) agreeCount += 1;
      }
    }

    return {
      tahaBare,
      tahaPrincess,
      asudeBare,
      asudePrincess,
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
  const myParsed = parseAnswer(myRow?.answer_text || '');
  const partnerParsed = parseAnswer(partnerRow?.answer_text || '');
  const bothVoted = Boolean(myParsed.choice && partnerParsed.choice);
  const agreed = bothVoted && myParsed.choice === partnerParsed.choice;

  const handleVote = async (
    choice: PrincessChoice,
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
        answer_text: encodeAnswer(choice, noteToUse),
      });
      onAnswerSaved(saved, Boolean(myRow));
      setNoteDraft('');
      const isNoteUpdate = explicitNote !== undefined && Boolean(myRow);
      if (isNoteUpdate) {
        showToast('Savunman eklendi! 💬', 'romantic');
      } else if (partnerParsed.choice) {
        if (partnerParsed.choice === choice) {
          triggerConfetti(2000);
          showToast(
            choice === 'bare'
              ? 'İkiniz de Olması Gereken dediniz! 👏'
              : 'İkiniz de Prenses Muamelesi dediniz! 👑',
            'romantic',
          );
        } else {
          if (e) triggerSparkleBurst(e.clientX, e.clientY);
          showToast('Tartışma çıktı! Kim haklı? 😂', 'info');
        }
      } else {
        if (e) triggerSparkleBurst(e.clientX, e.clientY);
        showToast(`${CHOICE_META[choice].emoji} Gizli kararın kaydedildi!`, 'romantic');
      }

      if (mode === 'supabase' && !myRow) {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} Prenses Muamelesi? oynadı 👑`,
          body: `"${activeCard.text.slice(0, 70)}"`,
          tag: 'tahasude-princess',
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
    if (!couple || !user || !customText.trim() || saving) return;
    setSaving(true);
    try {
      const qId = `princess-custom-${Date.now()}`;
      const saved = await dataService.saveAnswer({
        couple_id: couple.id,
        question_id: qId,
        question_text: customText.trim(),
        answer_text: encodeAnswer(customChoice, ''),
      });
      onAnswerSaved(saved, false);
      setCustomText('');
      setCustomChoice('princess');
      setComposerOpen(false);
      setCategory('custom');
      setCursor(0);
      showToast('Senaryo eklendi! Sıra sevgilinde 👑', 'romantic');
      if (mode === 'supabase') {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} yeni bir senaryo ekledi 👑`,
          body: `"${saved.question_text.slice(0, 70)}"`,
          tag: 'tahasude-princess',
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
              <Crown className="h-5 w-5 text-amber-500 dark:text-amber-300" />
              Prenses Muamelesi mi? 👑
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {stats.bothCount > 0
                ? `${stats.bothCount} karar açıldı · %${stats.agreePct} uyum`
                : `${fullDeck.length} senaryo — Olması Gereken mi, Prenses Muamelesi mi?`}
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

        {/* Standart Ölçer */}
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl bg-lavender-50/85 px-3 py-2 dark:bg-lavender-500/15">
            <div className="text-[11px] font-semibold text-lavender-500 dark:text-lavender-200">Taha</div>
            <div className="font-display text-lg font-bold text-stone-900 dark:text-white">
              ✅ {stats.tahaBare} · 👑 {stats.tahaPrincess}
            </div>
          </div>
          <div className="rounded-2xl bg-blush-50/85 px-3 py-2 dark:bg-blush-500/15">
            <div className="text-[11px] font-semibold text-blush-500 dark:text-blush-200">Asude</div>
            <div className="font-display text-lg font-bold text-stone-900 dark:text-white">
              ✅ {stats.asudeBare} · 👑 {stats.asudePrincess}
            </div>
          </div>
        </div>

        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {PRINCESS_CATEGORIES.map((c) => (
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
            Kendi Senaryonu Ekle 👑
          </h3>
          <input
            type="text"
            required
            maxLength={140}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="Senaryo (ör. sabah portakal suyunu sıkıp getirmesi...)"
            className="glass-input text-base sm:text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            {(['bare', 'princess'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCustomChoice(c)}
                className={`rounded-2xl bg-gradient-to-br py-2.5 text-xs font-bold transition ${CHOICE_META[c].btn} ${
                  customChoice === c ? 'ring-2 ring-stone-700 dark:ring-white' : 'opacity-70'
                }`}
              >
                {CHOICE_META[c].emoji} {CHOICE_META[c].label}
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
              : PRINCESS_CATEGORIES.find((c) => c.id === activeCard.category)?.label || 'Senaryo'}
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

        {!myParsed.choice && partnerParsed.choice && (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-amber-50/90 px-4 py-2.5 text-center text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
            <EyeOff className="h-4 w-4 shrink-0" />
            <span>{partnerName} kararını gizlice verdi — görmek için önce sen seç!</span>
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
              ? myParsed.choice === 'bare'
                ? '✅ İkiniz de "Olması Gereken" dediniz — Standartlar yüksek! 👏'
                : '👑 İkiniz de "Prenses Muamelesi" dediniz — Şımartılmak güzeldir! ✨'
              : `😂 TARTIŞMA ÇIKTI! Sen ${CHOICE_META[myParsed.choice!].shortLabel}, ${partnerName} ${CHOICE_META[partnerParsed.choice!].shortLabel} dedi!`}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {(['bare', 'princess'] as const).map((c) => {
            const meta = CHOICE_META[c];
            const iPicked = myParsed.choice === c;
            const partnerPicked = bothVoted && partnerParsed.choice === c;
            return (
              <button
                key={c}
                type="button"
                disabled={saving}
                onClick={(e) => handleVote(c, e)}
                className={`flex min-h-[124px] flex-col items-center justify-center gap-2 rounded-3xl bg-gradient-to-br p-4 text-center transition-transform active:scale-95 ${meta.btn} ${
                  iPicked
                    ? c === 'princess'
                      ? 'ring-2 ring-blush-400 shadow-md'
                      : 'ring-2 ring-lavender-500 shadow-md'
                    : 'ring-1 ring-stone-200/70 dark:ring-white/10'
                }`}
              >
                <span className="text-3xl leading-none">{meta.emoji}</span>
                <span className="font-display text-lg font-bold leading-tight sm:text-xl">
                  {meta.label}
                </span>
                <div className="flex flex-wrap justify-center gap-1">
                  {iPicked && (
                    <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-stone-700">
                      ✓ Sen
                    </span>
                  )}
                  {partnerPicked && (
                    <span className="rounded-full bg-stone-900/80 px-2.5 py-0.5 text-[10px] font-bold text-white">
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
            placeholder="Neden? Kısa savunmanı yaz..."
            className="glass-input flex-1 py-2 text-base sm:text-sm"
          />
          {myParsed.choice && noteDraft.trim() && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleVote(myParsed.choice!, undefined, noteDraft)}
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
            <span>Oynadığımız Senaryolar ({stats.playedCount})</span>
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
                  const tc = parseAnswer(tRow?.answer_text || '').choice;
                  const ac = parseAnswer(aRow?.answer_text || '').choice;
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
                        {tc ? CHOICE_META[tc].emoji : '⬜'} · {ac ? CHOICE_META[ac].emoji : '⬜'}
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
