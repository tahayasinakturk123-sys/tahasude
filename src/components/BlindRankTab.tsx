import React, { useMemo, useState } from 'react';
import { Dices, ListOrdered, RotateCcw } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { BLIND_RANK_PACKS, type BlindRankItem } from '../lib/extraGamesData';
import { getTodayIso } from '../lib/dateUtils';
import { triggerConfetti, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import type { QuestionAnswer } from '../types';

interface BlindRankTabProps {
  answers: QuestionAnswer[];
  onAnswerSaved: (saved: QuestionAnswer, wasEdit: boolean) => void;
}

const SLOT_LABELS = ['🥇', '🥈', '🥉', '4️⃣', '🙈'];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededPickFive(items: BlindRankItem[], seedStr: string): BlindRankItem[] {
  const copy = [...items];
  let seed = hashSeed(seedStr);
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 5);
}

function randomPickFive(items: BlindRankItem[]): BlindRankItem[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 5);
}

function parseSavedRanking(raw: string): string[] | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length === 5 && parsed.every((x) => typeof x === 'string')) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function calcOrderMatchPct(a: string[], b: string[]): number {
  let maxDist = 0;
  let totalDist = 0;
  for (let i = 0; i < 5; i++) {
    const j = b.indexOf(a[i]);
    const dist = j === -1 ? 4 : Math.abs(i - j);
    totalDist += dist;
    maxDist += 4;
  }
  return Math.max(0, Math.round((1 - totalDist / maxDist) * 100));
}

export const BlindRankTab: React.FC<BlindRankTabProps> = ({ answers, onAnswerSaved }) => {
  const { couple, user, members, mode, showToast } = useUniverse();
  const todayIso = getTodayIso();

  const [packId, setPackId] = useState<string>(BLIND_RANK_PACKS[0].id);
  const [playMode, setPlayMode] = useState<'daily' | 'random'>('daily');
  const [randomSeed, setRandomSeed] = useState(0);
  const [saving, setSaving] = useState(false);

  const pack = useMemo(
    () => BLIND_RANK_PACKS.find((p) => p.id === packId) || BLIND_RANK_PACKS[0],
    [packId],
  );

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  const deck = useMemo(
    () =>
      playMode === 'daily'
        ? seededPickFive(pack.items, `${pack.id}::${todayIso}`)
        : randomPickFive(pack.items),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pack, playMode, todayIso, randomSeed],
  );

  const [slots, setSlots] = useState<Array<BlindRankItem | null>>([null, null, null, null, null]);
  const [cardIdx, setCardIdx] = useState(0);

  const qId = `tierlist-${pack.id}-${todayIso}`;
  const todayRows = useMemo(
    () => answers.filter((a) => a.question_id === qId),
    [answers, qId],
  );
  const mySavedRow = todayRows.find((r) => r.author_id === user?.id) || null;
  const partnerSavedRow = todayRows.find((r) => r.author_id !== user?.id) || null;
  const mySavedOrder = parseSavedRanking(mySavedRow?.answer_text || '');
  const partnerSavedOrder = parseSavedRanking(partnerSavedRow?.answer_text || '');

  const isLocalComplete = slots.every(Boolean);
  const activeItem = !isLocalComplete ? deck[cardIdx] : null;

  const resetLocalBoard = (nextPackId = packId, nextMode = playMode) => {
    setPackId(nextPackId);
    setPlayMode(nextMode);
    setSlots([null, null, null, null, null]);
    setCardIdx(0);
    if (nextMode === 'random') setRandomSeed((s) => s + 1);
  };

  const handleLockSlot = async (slotIndex: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (!activeItem || slots[slotIndex] !== null || saving) return;
    triggerSparkleBurst(e.clientX, e.clientY);

    const nextSlots = slots.map((item, i) => (i === slotIndex ? activeItem : item));
    setSlots(nextSlots);

    if (cardIdx + 1 < 5) {
      setCardIdx((i) => i + 1);
      return;
    }

    // Completed all 5!
    triggerConfetti(2200);
    if (playMode === 'daily' && couple && user) {
      const orderLabels = nextSlots.map((item) => item!.label);
      setSaving(true);
      try {
        const saved = await dataService.saveAnswer({
          id: mySavedRow?.id,
          couple_id: couple.id,
          question_id: qId,
          question_text: `${pack.emoji} ${pack.title} (${todayIso})`,
          answer_text: JSON.stringify(orderLabels),
        });
        onAnswerSaved(saved, Boolean(mySavedRow));
        showToast('Sıralaman kaydedildi! 🏆', 'romantic');
        if (mode === 'supabase' && !mySavedRow) {
          void sendPartnerPush(couple.id, {
            title: `${user.display_name || 'Sevgilin'} Kör Sıralama yaptı 🏆`,
            body: `${pack.emoji} ${pack.title} — sen de sırala, uyumu görün!`,
            tag: 'tahasude-tierlist',
          });
        }
      } catch {
        showToast('Sıralama kaydedilemedi.', 'error');
      } finally {
        setSaving(false);
      }
    }
  };

  const displayOrder =
    playMode === 'daily' && mySavedOrder && !isLocalComplete
      ? mySavedOrder
      : isLocalComplete
        ? slots.map((s) => s!.label)
        : null;

  const findEmoji = (label: string) => pack.items.find((i) => i.label === label)?.emoji || '✨';

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
              <ListOrdered className="h-5 w-5 text-blush-500 dark:text-blush-300" />
              Kör Sıralama 🏆
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {BLIND_RANK_PACKS.length} kategori — sıradakini bilmeden 1’den 5’e kilitle!
            </p>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => resetLocalBoard(packId, 'daily')}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                playMode === 'daily'
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-white/80 text-stone-600 dark:bg-white/10 dark:text-stone-300'
              }`}
            >
              Ortak Tur 💕
            </button>
            <button
              type="button"
              onClick={() => resetLocalBoard(packId, 'random')}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                playMode === 'random'
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-white/80 text-stone-600 dark:bg-white/10 dark:text-stone-300'
              }`}
            >
              Rastgele 🎲
            </button>
          </div>
        </div>

        {/* 20 Packs Scrollable Rail */}
        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {BLIND_RANK_PACKS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => resetLocalBoard(p.id, playMode)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                packId === p.id
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-white/80 text-stone-600 hover:bg-white dark:bg-white/5 dark:text-stone-300'
              }`}
            >
              {p.emoji} {p.title}
            </button>
          ))}
        </div>
      </div>

      {/* Main Stage */}
      <div className="glass-card space-y-5 p-5 sm:p-7">
        {!displayOrder ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
                {pack.emoji} {pack.title}
              </span>
              <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
                Kart {cardIdx + 1} / 5
              </span>
            </div>

            {activeItem && (
              <div
                key={`${packId}-${randomSeed}-${cardIdx}`}
                className="animate-tab-enter rounded-3xl bg-gradient-to-br from-blush-50/95 via-cream-50/90 to-lavender-50/95 p-5 text-center ring-1 ring-blush-100/80 dark:from-blush-500/15 dark:via-night-900/60 dark:to-lavender-500/15 dark:ring-white/10"
              >
                <div className="text-5xl leading-none" aria-hidden="true">
                  {activeItem.emoji}
                </div>
                <h3 className="mt-2 font-display text-3xl font-bold text-stone-900 dark:text-white">
                  {activeItem.label}
                </h3>
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  Bunu kaçıncı sıraya kilitliyorsun?
                </p>
              </div>
            )}

            <div className="space-y-2">
              {slots.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={item !== null || saving}
                  onClick={(e) => handleLockSlot(idx, e)}
                  className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition-transform active:scale-[0.98] ${
                    item
                      ? 'bg-gradient-to-r from-blush-50/90 to-lavender-50/90 ring-1 ring-blush-200/80 dark:from-blush-500/15 dark:to-lavender-500/15 dark:ring-white/10'
                      : 'border border-dashed border-stone-300/90 bg-white/70 hover:border-blush-400 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold shadow-sm dark:bg-night-900">
                    {SLOT_LABELS[idx]}
                  </span>
                  {item ? (
                    <span className="font-semibold text-stone-800 dark:text-white">
                      {item.emoji} {item.label}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-stone-400">
                      {idx + 1}. sıraya kilitle
                    </span>
                  )}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="animate-tab-enter space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                  {pack.emoji} {pack.title} Sıralaman
                </h3>
                {playMode === 'daily' && partnerSavedOrder && (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                    Sıralama Uyumu: %{calcOrderMatchPct(displayOrder, partnerSavedOrder)} 💕
                  </p>
                )}
              </div>
              <div className="flex gap-1.5">
                {playMode === 'random' && (
                  <button
                    type="button"
                    onClick={() => resetLocalBoard(packId, 'random')}
                    className="btn-primary px-3.5 py-2 text-xs"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    Yeni 5 Kart
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSlots([null, null, null, null, null]);
                    setCardIdx(0);
                    if (playMode === 'daily') setPlayMode('random');
                    setRandomSeed((s) => s + 1);
                  }}
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Tekrar
                </button>
              </div>
            </div>

            <div className={`grid grid-cols-1 gap-3 ${playMode === 'daily' && partnerSavedOrder ? 'sm:grid-cols-2' : ''}`}>
              <div className="space-y-2 rounded-3xl bg-white/75 p-4 ring-1 ring-stone-200/70 dark:bg-night-900/55 dark:ring-white/10">
                <p className="text-xs font-semibold text-blush-500 dark:text-blush-300">
                  {user?.display_name || 'Senin'} Sıralaman
                </p>
                {displayOrder.map((label, idx) => (
                  <div key={label} className="flex items-center gap-2 text-sm font-medium text-stone-800 dark:text-stone-100">
                    <span>{SLOT_LABELS[idx]}</span>
                    <span>{findEmoji(label)} {label}</span>
                  </div>
                ))}
              </div>

              {playMode === 'daily' && partnerSavedOrder ? (
                <div className="space-y-2 rounded-3xl bg-gradient-to-br from-lavender-50/85 to-blush-50/75 p-4 ring-1 ring-lavender-200/70 dark:from-lavender-500/15 dark:to-blush-500/15 dark:ring-white/10">
                  <p className="text-xs font-semibold text-lavender-500 dark:text-lavender-300">
                    {partnerName}’in Sıralaması
                  </p>
                  {partnerSavedOrder.map((label, idx) => (
                    <div key={label} className="flex items-center gap-2 text-sm font-medium text-stone-800 dark:text-stone-100">
                      <span>{SLOT_LABELS[idx]}</span>
                      <span>{findEmoji(label)} {label}</span>
                    </div>
                  ))}
                </div>
              ) : playMode === 'daily' ? (
                <div className="rounded-2xl border border-dashed border-stone-200 bg-white/50 p-3 text-center text-xs text-stone-500 dark:border-white/10 dark:bg-white/5 dark:text-stone-400">
                  💌 {partnerName} bugünkü <strong>{pack.title}</strong> turunu sıralayınca yan yana açılacak!
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
