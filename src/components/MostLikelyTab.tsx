import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Dices, EyeOff } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  MOST_LIKELY_CATEGORIES,
  MOST_LIKELY_QUESTIONS,
  type MostLikelyCategory,
} from '../lib/gameQuestions';
import { triggerConfetti, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import type { QuestionAnswer } from '../types';

interface MostLikelyTabProps {
  answers: QuestionAnswer[];
  onAnswerSaved: (saved: QuestionAnswer, wasEdit: boolean) => void;
}

function normalizePick(raw: string): 'taha' | 'asude' | null {
  const v = (raw || '').trim().toLocaleLowerCase('tr-TR');
  if (v === 'taha' || v === 'asude') return v;
  return null;
}

function labelForPick(pick: 'taha' | 'asude'): string {
  return pick === 'asude' ? 'Asude' : 'Taha';
}

export const MostLikelyTab: React.FC<MostLikelyTabProps> = ({ answers, onAnswerSaved }) => {
  const { couple, user, members, mode, showToast } = useUniverse();

  const [category, setCategory] = useState<MostLikelyCategory>('all');
  const [cursor, setCursor] = useState(0);
  const [saving, setSaving] = useState(false);

  const filteredPool = useMemo(
    () =>
      category === 'all'
        ? MOST_LIKELY_QUESTIONS
        : MOST_LIKELY_QUESTIONS.filter((q) => q.category === category),
    [category],
  );

  const count = filteredPool.length;
  const safeIdx = count ? ((cursor % count) + count) % count : 0;
  const currentQ = filteredPool[safeIdx];
  const currentQId = `mostlikely-${currentQ.id}`;

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  const stats = useMemo(() => {
    const byId = new Map<string, QuestionAnswer[]>();
    let tahaVotes = 0;
    let asudeVotes = 0;
    let bothCount = 0;
    let agreeCount = 0;

    for (const a of answers) {
      if (!a.question_id.startsWith('mostlikely-')) continue;
      const pick = normalizePick(a.answer_text);
      if (!pick) continue;
      if (pick === 'taha') tahaVotes += 1;
      else asudeVotes += 1;
      const arr = byId.get(a.question_id) || [];
      arr.push(a);
      byId.set(a.question_id, arr);
    }

    for (const list of byId.values()) {
      const unique = new Map<string, 'taha' | 'asude'>();
      for (const item of list) {
        const p = normalizePick(item.answer_text);
        if (p && !unique.has(item.author_id)) unique.set(item.author_id, p);
      }
      if (unique.size >= 2) {
        bothCount += 1;
        const vals = Array.from(unique.values());
        if (vals[0] === vals[1]) agreeCount += 1;
      }
    }

    return {
      byId,
      tahaVotes,
      asudeVotes,
      bothCount,
      agreePct: bothCount > 0 ? Math.round((agreeCount / bothCount) * 100) : 0,
    };
  }, [answers]);

  const rows = stats.byId.get(currentQId) || [];
  const myRow = rows.find((r) => r.author_id === user?.id) || null;
  const partnerRow = rows.find((r) => r.author_id !== user?.id) || null;
  const myPick = normalizePick(myRow?.answer_text || '');
  const partnerPick = normalizePick(partnerRow?.answer_text || '');
  const bothVoted = Boolean(myPick && partnerPick);
  const agreed = bothVoted && myPick === partnerPick;

  const handleVote = async (pick: 'taha' | 'asude', e: React.MouseEvent<HTMLButtonElement>) => {
    if (!couple || !user || saving) return;
    setSaving(true);
    try {
      const saved = await dataService.saveAnswer({
        id: myRow?.id,
        couple_id: couple.id,
        question_id: currentQId,
        question_text: currentQ.text,
        answer_text: pick,
      });
      onAnswerSaved(saved, Boolean(myRow));
      if (partnerPick && partnerPick === pick) {
        triggerConfetti(2000);
        showToast(`İkiniz de ${labelForPick(pick)} dediniz! 😂🎉`, 'romantic');
      } else if (partnerPick && partnerPick !== pick) {
        triggerSparkleBurst(e.clientX, e.clientY);
        showToast('Farklı düşündünüz! Hadi kim haklı? 👀', 'info');
      } else {
        triggerSparkleBurst(e.clientX, e.clientY);
        showToast(`Gizli oyun kaydedildi! ${partnerName} seçince açılacak 👀`, 'romantic');
      }
      if (mode === 'supabase' && !myRow) {
        void sendPartnerPush(couple.id, {
          title: `${user.display_name || 'Sevgilin'} "Hangimiz?" oynadı 👆`,
          body: `"${currentQ.text}"`,
          tag: 'tahasude-mostlikely',
        });
      }
    } catch {
      showToast('Oy kaydedilemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRandom = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerSparkleBurst(e.clientX, e.clientY);
    let next = Math.floor(Math.random() * count);
    if (next === safeIdx) next = (next + 1) % count;
    setCursor(next);
  };

  return (
    <div className="space-y-4">
      <div className="glass-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
              Hangimiz Daha Çok? 👆
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {stats.bothCount > 0
                ? `${stats.bothCount} kart açıldı · %${stats.agreePct} aynı fikir`
                : 'Gizlice oy verin — ikiniz de seçince sonuç açılır!'}
            </p>
          </div>
          <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
            #{safeIdx + 1} / {count}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl bg-lavender-50/85 px-3 py-2 dark:bg-lavender-500/15">
            <div className="text-[11px] font-semibold text-lavender-500 dark:text-lavender-200">Taha</div>
            <div className="font-display text-xl font-bold text-stone-900 dark:text-white">{stats.tahaVotes} oy</div>
          </div>
          <div className="rounded-2xl bg-blush-50/85 px-3 py-2 dark:bg-blush-500/15">
            <div className="text-[11px] font-semibold text-blush-500 dark:text-blush-200">Asude</div>
            <div className="font-display text-xl font-bold text-stone-900 dark:text-white">{stats.asudeVotes} oy</div>
          </div>
        </div>

        <div className="no-scrollbar mt-3 flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {MOST_LIKELY_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategory(c.id);
                setCursor(0);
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

      <div className="glass-card space-y-5 p-5 sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
            Gizli Oylama
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCursor((c) => c - 1)}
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
              onClick={() => setCursor((c) => c + 1)}
              className="btn-secondary p-2"
              aria-label="Sonraki kart"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <h3
          key={currentQ.id}
          className="animate-tab-enter text-center font-display text-3xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-4xl"
        >
          {currentQ.text}
        </h3>

        {!myPick && partnerPick && (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-amber-50/90 px-4 py-2.5 text-center text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
            <EyeOff className="h-4 w-4 shrink-0" />
            <span>{partnerName} seçimini gizlice yaptı — görmek için önce sen oy ver!</span>
          </div>
        )}

        {bothVoted && (
          <div
            className={`animate-tab-enter rounded-2xl px-4 py-2.5 text-center text-sm font-semibold ${
              agreed
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/25'
                : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-400/25'
            }`}
          >
            {agreed
              ? `🎉 İkiniz de ${labelForPick(myPick!)} dediniz! Yakalandı! 😂`
              : `😂 Sen ${labelForPick(myPick!)} dedin, ${partnerName} ise ${labelForPick(partnerPick!)} dedi!`}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {(['taha', 'asude'] as const).map((pick) => {
            const isTaha = pick === 'taha';
            const selected = myPick === pick;
            const revealedPartner = bothVoted && partnerPick === pick;
            return (
              <button
                key={pick}
                type="button"
                disabled={saving}
                onClick={(e) => handleVote(pick, e)}
                className={`flex min-h-[118px] flex-col items-center justify-center gap-2 rounded-3xl p-4 font-display text-2xl font-bold transition-transform active:scale-95 ${
                  isTaha
                    ? 'bg-gradient-to-br from-lavender-100 to-indigo-100/90 text-stone-900 dark:from-lavender-500/25 dark:to-indigo-500/20 dark:text-white'
                    : 'bg-gradient-to-br from-blush-100 to-rose-100/90 text-stone-900 dark:from-blush-500/25 dark:to-rose-500/20 dark:text-white'
                } ${
                  selected
                    ? isTaha
                      ? 'ring-2 ring-lavender-500 shadow-md'
                      : 'ring-2 ring-blush-500 shadow-md'
                    : 'ring-1 ring-white/80 dark:ring-white/10'
                }`}
              >
                <span>{labelForPick(pick)}</span>
                <div className="flex flex-wrap justify-center gap-1 font-sans">
                  {selected && (
                    <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold text-stone-700">
                      ✓ Senin oyun
                    </span>
                  )}
                  {revealedPartner && (
                    <span className="rounded-full bg-stone-900/80 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      {partnerName}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
