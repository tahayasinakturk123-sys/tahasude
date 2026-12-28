import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Dices, Scale } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  CONFLICTING_DILEMMAS,
  DILEMMA_CATEGORIES,
  type DilemmaCategory,
} from '../lib/gameQuestions';
import { triggerConfetti, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import type { QuestionAnswer } from '../types';

interface DilemmasTabProps {
  answers: QuestionAnswer[];
  onAnswerSaved: (saved: QuestionAnswer, wasEdit: boolean) => void;
}

function parseChoice(raw: string): { choice: 'A' | 'B' | null; note: string } {
  if (!raw) return { choice: null, note: '' };
  const idx = raw.indexOf('::');
  const head = (idx === -1 ? raw : raw.slice(0, idx)).trim().toUpperCase();
  const note = idx === -1 ? '' : raw.slice(idx + 2).trim();
  if (head === 'A' || head === 'B') return { choice: head, note };
  return { choice: null, note: '' };
}

function encodeChoice(choice: 'A' | 'B', note: string): string {
  const clean = note.trim().slice(0, 140);
  return clean ? `${choice}::${clean}` : choice;
}

function getPartnerBadgeClass(name: string): string {
  return name.trim().toLocaleLowerCase('tr-TR') === 'asude'
    ? 'bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200'
    : 'bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200';
}

export const DilemmasTab: React.FC<DilemmasTabProps> = ({ answers, onAnswerSaved }) => {
  const { couple, user, members, mode, getMemberName, showToast } = useUniverse();

  const [category, setCategory] = useState<DilemmaCategory>('all');
  const [cursor, setCursor] = useState(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const filteredPool = useMemo(
    () =>
      category === 'all'
        ? CONFLICTING_DILEMMAS
        : CONFLICTING_DILEMMAS.filter((d) => d.category === category),
    [category],
  );

  const safeIndex = filteredPool.length ? ((cursor % filteredPool.length) + filteredPool.length) % filteredPool.length : 0;
  const activeDilemma = filteredPool[safeIndex];

  const dilemmaAnswers = useMemo(
    () => answers.filter((a) => a.question_id.startsWith('dilemma-')),
    [answers],
  );

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  // Live match / clash stats across all dilemmas both partners voted on
  const matchStats = useMemo(() => {
    const byId = new Map<string, QuestionAnswer[]>();
    for (const a of dilemmaAnswers) {
      const list = byId.get(a.question_id) || [];
      list.push(a);
      byId.set(a.question_id, list);
    }
    let bothCount = 0;
    let sameCount = 0;
    let clashCount = 0;
    const playedIds: string[] = [];

    for (const [qid, list] of byId.entries()) {
      playedIds.push(qid);
      const uniqueAuthors = new Map<string, 'A' | 'B'>();
      for (const item of list) {
        const parsed = parseChoice(item.answer_text);
        if (parsed.choice && !uniqueAuthors.has(item.author_id)) {
          uniqueAuthors.set(item.author_id, parsed.choice);
        }
      }
      if (uniqueAuthors.size >= 2) {
        bothCount += 1;
        const vals = Array.from(uniqueAuthors.values());
        if (vals[0] === vals[1]) sameCount += 1;
        else clashCount += 1;
      }
    }

    const matchPct = bothCount > 0 ? Math.round((sameCount / bothCount) * 100) : 0;
    return { playedCount: playedIds.length, bothCount, sameCount, clashCount, matchPct, byId };
  }, [dilemmaAnswers]);

  const currentQId = `dilemma-${activeDilemma.id}`;
  const currentRows = matchStats.byId.get(currentQId) || [];
  const myRow = currentRows.find((r) => r.author_id === user?.id) || null;
  const partnerRow = currentRows.find((r) => r.author_id !== user?.id) || null;
  const myParsed = parseChoice(myRow?.answer_text || '');
  const partnerParsed = parseChoice(partnerRow?.answer_text || '');

  const bothVoted = Boolean(myParsed.choice && partnerParsed.choice);
  const isMatched = bothVoted && myParsed.choice === partnerParsed.choice;

  const handleVote = async (
    choice: 'A' | 'B',
    event?: React.MouseEvent<HTMLButtonElement>,
    customNote?: string,
  ) => {
    if (!couple || !user || saving) return;
    setSaving(true);
    const noteToUse = customNote !== undefined ? customNote : noteDraft || myParsed.note;
    try {
      const saved = await dataService.saveAnswer({
        id: myRow?.id,
        couple_id: couple.id,
        question_id: currentQId,
        question_text: `${activeDilemma.optionA} || ${activeDilemma.optionB}`,
        answer_text: encodeChoice(choice, noteToUse),
      });
      onAnswerSaved(saved, Boolean(myRow));
      setNoteDraft('');
      if (partnerParsed.choice && partnerParsed.choice === choice) {
        triggerConfetti(2000);
        showToast('Aynı fikirdesiniz! Harika uyum 🎉', 'romantic');
      } else if (partnerParsed.choice && partnerParsed.choice !== choice) {
        if (event) triggerSparkleBurst(event.clientX, event.clientY);
        showToast('Çeliştiniz! 😈 Kim haklı tartışmaya hazır olun!', 'info');
      } else {
        if (event) triggerSparkleBurst(event.clientX, event.clientY);
        showToast('Seçimin kaydedildi! Bakalım sevgilin ne seçecek 👀', 'romantic');
      }
      if (mode === 'supabase' && !myRow) {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} bir ikilemde seçimini yaptı ⚖️`,
          body: `"${activeDilemma.optionA}" mı, "${activeDilemma.optionB}" mı?`,
          tag: 'tahasude-dilemma',
        });
      }
    } catch {
      showToast('Seçim kaydedilemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRandom = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerSparkleBurst(e.clientX, e.clientY);
    setNoteDraft('');
    if (filteredPool.length <= 1) return;
    let next = Math.floor(Math.random() * filteredPool.length);
    if (next === safeIndex) next = (next + 1) % filteredPool.length;
    setCursor(next);
  };

  const jumpToDilemma = (dilemmaId: string) => {
    setCategory('all');
    const idx = CONFLICTING_DILEMMAS.findIndex((d) => d.id === dilemmaId);
    if (idx !== -1) {
      setCursor(idx);
      setNoteDraft('');
      setHistoryOpen(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Match Meter & Category Filter */}
      <div className="glass-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
              <Scale className="h-5 w-5 text-blush-500 dark:text-blush-300" />
              Çelişkili Sorular
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {matchStats.bothCount > 0
                ? `${matchStats.bothCount} ortak ikilem · %${matchStats.matchPct} uyum (${matchStats.sameCount} aynı, ${matchStats.clashCount} çelişki 😈)`
                : `${CONFLICTING_DILEMMAS.length} zor & eğlenceli ikilem — ikiniz de seçin, uyumu görün!`}
            </p>
          </div>
          <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
            #{safeIndex + 1} / {filteredPool.length}
          </span>
        </div>

        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {DILEMMA_CATEGORIES.map((c) => (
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
        </div>
      </div>

      {/* Main Interactive A vs B Stage */}
      <div className="glass-card space-y-4 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
            Hangisini seçerdin?
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setNoteDraft('');
                setCursor((c) => c - 1);
              }}
              className="btn-secondary p-2"
              aria-label="Önceki ikilem"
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
              aria-label="Sonraki ikilem"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Result Banner when both voted */}
        {bothVoted && (
          <div
            className={`animate-tab-enter rounded-2xl px-4 py-2.5 text-center text-sm font-semibold ${
              isMatched
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/25'
                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/25'
            }`}
          >
            {isMatched
              ? '🎉 Aynı fikirdesiniz! Kalpleriniz aynı şeyi seçti 💕'
              : `😈 Çeliştiniz! Sen ${myParsed.choice}, ${partnerName} ${partnerParsed.choice} seçti — kim haklı?`}
          </div>
        )}

        <div key={activeDilemma.id} className="animate-tab-enter relative grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          {(['A', 'B'] as const).map((side) => {
            const optionText = side === 'A' ? activeDilemma.optionA : activeDilemma.optionB;
            const iPicked = myParsed.choice === side;
            const partnerPicked = partnerParsed.choice === side;
            const baseGrad =
              side === 'A'
                ? 'from-blush-50/95 to-rose-50/80 dark:from-blush-500/15 dark:to-rose-500/10'
                : 'from-lavender-50/95 to-indigo-50/80 dark:from-lavender-500/15 dark:to-indigo-500/10';
            const ringStyle = iPicked
              ? side === 'A'
                ? 'ring-2 ring-blush-400 shadow-md'
                : 'ring-2 ring-lavender-400 shadow-md'
              : 'ring-1 ring-stone-200/70 hover:ring-blush-300 dark:ring-white/10';

            return (
              <button
                key={side}
                type="button"
                disabled={saving}
                onClick={(e) => handleVote(side, e)}
                className={`flex min-h-[124px] flex-col items-center justify-center rounded-3xl bg-gradient-to-br p-5 text-center transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98] ${baseGrad} ${ringStyle}`}
              >
                <span className="mb-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-xs font-bold text-stone-700 shadow-sm dark:bg-night-900/80 dark:text-stone-200">
                  {side}
                </span>
                <span className="font-display text-xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-2xl">
                  {optionText}
                </span>

                {(iPicked || partnerPicked) && (
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    {iPicked && (
                      <span className={`pill-badge ${getPartnerBadgeClass(user?.display_name || 'Taha')}`}>
                        ✓ {user?.display_name || 'Sen'}
                      </span>
                    )}
                    {partnerPicked && (
                      <span className={`pill-badge ${getPartnerBadgeClass(partnerName)}`}>
                        ✓ {partnerName}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}

          <div
            className="pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold tracking-widest text-stone-400 shadow-sm ring-1 ring-stone-200/60 dark:bg-night-800 dark:ring-white/15 sm:block"
            aria-hidden="true"
          >
            VEYA
          </div>
        </div>

        {/* Partner & Own short defense notes */}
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

        {/* Optional 1-line defense note */}
        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            maxLength={140}
            placeholder="İstersen kısa savunmanı yaz (ör. çünkü daha romantik!)..."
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

      {/* Collapsible Played Dilemmas History */}
      {matchStats.playedCount > 0 && (
        <div className="glass-card p-4">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-semibold text-stone-600 dark:text-stone-300"
          >
            <span>Oynadığımız İkilemler ({matchStats.playedCount})</span>
            {historyOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {historyOpen && (
            <div className="animate-tab-enter mt-3 space-y-2 border-t border-stone-200/60 pt-3 dark:border-white/10">
              {CONFLICTING_DILEMMAS.filter((d) => matchStats.byId.has(`dilemma-${d.id}`)).map((d) => {
                const rows = matchStats.byId.get(`dilemma-${d.id}`) || [];
                const picks = rows.map((r) => ({
                  name: getMemberName(r.author_id, r.author_name),
                  choice: parseChoice(r.answer_text).choice,
                }));
                const both = picks.length >= 2 && picks[0].choice && picks[1].choice;
                const same = both && picks[0].choice === picks[1].choice;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => jumpToDilemma(d.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-2xl bg-white/70 px-3.5 py-2.5 text-left text-xs transition hover:bg-white dark:bg-white/5 dark:hover:bg-white/10"
                  >
                    <span className="truncate font-medium text-stone-700 dark:text-stone-200">
                      {d.optionA} / {d.optionB}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        both
                          ? same
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200'
                          : 'bg-stone-100 text-stone-500 dark:bg-white/10 dark:text-stone-300'
                      }`}
                    >
                      {both ? (same ? 'Aynı 🎉' : 'Çeliştik 😈') : 'Bekliyor'}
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
