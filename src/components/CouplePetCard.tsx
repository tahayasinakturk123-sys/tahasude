import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock, Palette, X } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { supabase } from '../lib/supabase';
import {
  computeLiveStats,
  createDefaultPet,
  fetchCouplePet,
  getPetLevelInfo,
  PUPPY_ACCESSORIES,
  PUPPY_BREEDS,
  PUPPY_COLLARS,
  PUPPY_SPEECHES,
  saveCouplePet,
  type CouplePetRecord,
  type PuppyAccessory,
  type PuppyBreed,
  type PuppyCollar,
  type PuppyMood,
} from '../lib/couplePet';
import { formatRelativeTurkish } from '../lib/dateUtils';
import { triggerConfetti, triggerFloatingHearts, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import { PuppyAvatar } from './PuppyAvatar';

type CareAction = 'pet' | 'feed' | 'play' | 'bath' | 'sleep';

const CARE_BUTTONS: Array<{
  id: CareAction;
  emoji: string;
  label: string;
  mood: PuppyMood;
  xpGain: number;
  hungerDelta: number;
  happinessDelta: number;
  energyDelta: number;
  actionText: string;
  speech: string;
}> = [
  {
    id: 'pet',
    emoji: '🤍',
    label: 'Sev',
    mood: 'happy',
    xpGain: 8,
    hungerDelta: 0,
    happinessDelta: 14,
    energyDelta: 0,
    actionText: 'sevdi 🤍',
    speech: 'Mrr! Kulağımın arkası tam orası! 🥰',
  },
  {
    id: 'feed',
    emoji: '🦴',
    label: 'Mama',
    mood: 'eating',
    xpGain: 10,
    hungerDelta: 28,
    happinessDelta: 8,
    energyDelta: 4,
    actionText: 'mama verdi 🦴',
    speech: 'Ham hum! En lezzetli mama buuu! 🦴',
  },
  {
    id: 'play',
    emoji: '🎾',
    label: 'Oyna',
    mood: 'playing',
    xpGain: 15,
    hungerDelta: -6,
    happinessDelta: 22,
    energyDelta: -8,
    actionText: 'top oynadı 🎾',
    speech: 'Yakalıyoooorum! Hav hav! 🎾💨',
  },
  {
    id: 'bath',
    emoji: '🛁',
    label: 'Banyo',
    mood: 'bath',
    xpGain: 12,
    hungerDelta: 0,
    happinessDelta: 15,
    energyDelta: 12,
    actionText: 'köpük banyosu yaptırdı 🛁',
    speech: 'Mis gibi koktum! Şimdi kim daha tatlı? 🫧',
  },
  {
    id: 'sleep',
    emoji: '😴',
    label: 'Uyut',
    mood: 'sleepy',
    xpGain: 8,
    hungerDelta: -3,
    happinessDelta: 6,
    energyDelta: 32,
    actionText: 'uyuttu 😴',
    speech: 'İyi geceler Taha & Asude... zZz 🌙',
  },
];

export const CouplePetCard: React.FC = () => {
  const { couple, user, members, mode, showToast } = useUniverse();

  const [pet, setPet] = useState<CouplePetRecord | null>(null);
  const [mood, setMood] = useState<PuppyMood>('idle');
  const [bouncing, setBouncing] = useState(false);
  const [speech, setSpeech] = useState<string>('Hav! Bugün seni çok özledim 💕');
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const moodTimerRef = useRef<number | null>(null);
  const bounceTimerRef = useRef<number | null>(null);
  const lastPushAtRef = useRef<number>(0);

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  useEffect(() => {
    if (!couple) return;
    let cancelled = false;
    fetchCouplePet(couple.id, mode)
      .then((loaded) => {
        if (cancelled) return;
        setPet(loaded);
        setNameDraft(loaded.name);
        const randomLine = PUPPY_SPEECHES[Math.floor(Math.random() * PUPPY_SPEECHES.length)]
          .replace('{partner}', partnerName)
          .replace('{name}', loaded.name);
        setSpeech(randomLine);
      })
      .catch(() => {
        if (!cancelled) {
          const fallback = createDefaultPet(couple.id);
          setPet(fallback);
          setNameDraft(fallback.name);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [couple, mode, partnerName]);

  // Realtime sync between Taha & Asude's iPhones
  useEffect(() => {
    if (mode !== 'supabase' || !supabase || !couple) return;
    const client = supabase;
    const channel = client
      .channel(`couple_pets_${couple.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'couple_pets',
          filter: `couple_id=eq.${couple.id}`,
        },
        (payload) => {
          const incoming = payload.new as CouplePetRecord;
          if (!incoming?.couple_id) return;
          setPet(incoming);
          setNameDraft(incoming.name);
          if (incoming.last_action_by && incoming.last_action_by !== user?.display_name) {
            setSpeech(`${incoming.last_action_by} az önce ${incoming.last_action_text}`);
          }
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [mode, couple, user?.display_name]);

  useEffect(() => {
    return () => {
      if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
      if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current);
    };
  }, []);

  if (!pet || !couple) return null;

  const liveStats = computeLiveStats(pet);
  const levelInfo = getPetLevelInfo(pet.xp);

  const triggerAnimation = (nextMood: PuppyMood, durationMs = 2600) => {
    if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
    if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current);
    setMood(nextMood);
    setBouncing(false);
    window.requestAnimationFrame(() => setBouncing(true));
    bounceTimerRef.current = window.setTimeout(() => setBouncing(false), 680);
    moodTimerRef.current = window.setTimeout(() => setMood('idle'), durationMs);
  };

  const clampStat = (v: number) => Math.max(25, Math.min(100, Math.round(v)));

  const handleCare = async (action: CareAction, e?: React.MouseEvent<HTMLElement>) => {
    const def = CARE_BUTTONS.find((b) => b.id === action)!;
    triggerAnimation(def.mood, action === 'sleep' ? 3600 : 2500);
    setSpeech(def.speech);

    if (e) {
      if (action === 'pet' || action === 'feed') triggerFloatingHearts(e.clientX, e.clientY);
      else triggerSparkleBurst(e.clientX, e.clientY);
    }

    const prevLevel = getPetLevelInfo(pet.xp).level;
    const nextXp = pet.xp + def.xpGain;
    const nextLevel = getPetLevelInfo(nextXp).level;

    const updated: CouplePetRecord = {
      ...pet,
      xp: nextXp,
      hunger: clampStat(liveStats.hunger + def.hungerDelta),
      happiness: clampStat(liveStats.happiness + def.happinessDelta),
      energy: clampStat(liveStats.energy + def.energyDelta),
      last_action_by: user?.display_name || 'Sen',
      last_action_text: def.actionText,
      last_care_at: new Date().toISOString(),
    };

    setPet(updated);
    if (nextLevel > prevLevel) {
      triggerConfetti(2500);
      showToast(`🎉 ${updated.name} Seviye ${nextLevel} oldu! Yeni aksesuar açıldı!`, 'romantic');
    }

    const saved = await saveCouplePet(updated, mode);
    setPet(saved);

    // Gentle throttled push notification (max 1 per 10 mins)
    const now = Date.now();
    if (mode === 'supabase' && now - lastPushAtRef.current > 600_000) {
      lastPushAtRef.current = now;
      void sendPartnerPush(couple.id, {
        title: `${updated.name} çok mutlu! 🐾`,
        body: `${user?.display_name || 'Sevgilin'}, ${updated.name} için: ${def.actionText}`,
        tag: 'tahasude-pet',
      });
    }
  };

  const handleCustomize = async (
    patch: Partial<Pick<CouplePetRecord, 'name' | 'breed' | 'accessory' | 'collar_color'>>,
    toastMsg?: string,
  ) => {
    if (saving) return;
    setSaving(true);
    try {
      const next: CouplePetRecord = {
        ...pet,
        ...patch,
        last_action_by: user?.display_name || 'Sen',
        last_action_text: toastMsg ? 'yeni tarz yaptı ✨' : pet.last_action_text,
      };
      setPet(next);
      triggerAnimation('happy', 1800);
      const saved = await saveCouplePet(next, mode);
      setPet(saved);
      if (toastMsg) showToast(toastMsg, 'romantic');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameDraft.trim().slice(0, 18);
    if (!clean) return;
    void handleCustomize({ name: clean }, `Köpeğimizin yeni adı ${clean} 🐾`);
  };

  return (
    <section className="glass-card overflow-hidden p-4 sm:p-5">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="font-display text-2xl font-bold leading-none text-stone-900 dark:text-white">
              {pet.name}
            </h2>
            <span className="pill-badge bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
              Lv {levelInfo.level} · {levelInfo.title}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-stone-200/80 dark:bg-white/10">
              <div
                className="h-full origin-left rounded-full bg-gradient-to-r from-amber-400 to-blush-400 transition-transform duration-300"
                style={{ transform: `scaleX(${levelInfo.progressPct / 100})` }}
              />
            </div>
            <span className="text-[10px] font-semibold text-stone-400">
              {levelInfo.currentXp} / {levelInfo.nextXp} XP
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setWardrobeOpen((v) => !v)}
          className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
        >
          {wardrobeOpen ? <X className="h-3.5 w-3.5" /> : <Palette className="h-3.5 w-3.5 text-blush-500" />}
          <span>{wardrobeOpen ? 'Kapat' : 'Özelleştir'}</span>
        </button>
      </div>

      {/* Cozy Pastel Stage */}
      <div className="relative mt-3 flex flex-col items-center rounded-3xl bg-gradient-to-b from-sky-50/90 via-cream-50/90 to-emerald-50/75 px-3 pb-3 pt-4 ring-1 ring-white/80 dark:from-indigo-950/60 dark:via-night-900/70 dark:to-purple-950/45 dark:ring-white/10">
        {/* Cute floating clouds / stars */}
        <span className="pointer-events-none absolute left-4 top-3 text-base opacity-60" aria-hidden="true">
          ☁️
        </span>
        <span className="pointer-events-none absolute right-5 top-4 text-xs opacity-60" aria-hidden="true">
          ✨
        </span>

        {/* Speech Bubble */}
        <div
          key={speech}
          className="animate-tab-enter relative mb-1 max-w-[260px] rounded-2xl bg-white/95 px-3.5 py-1.5 text-center text-xs font-medium text-stone-700 shadow-sm ring-1 ring-blush-100/80 dark:bg-night-800/95 dark:text-stone-100 dark:ring-white/10"
        >
          {speech}
          <span
            className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-white/95 ring-b ring-r ring-blush-100/80 dark:bg-night-800/95 dark:ring-white/10"
            aria-hidden="true"
          />
        </div>

        {/* Clickable Interactive Puppy */}
        <button
          type="button"
          onClick={(e) => void handleCare('pet', e)}
          className="group cursor-pointer focus:outline-none"
          aria-label={`${pet.name}’yi sev`}
          title="Sevmek için dokun!"
        >
          <PuppyAvatar
            breed={pet.breed}
            accessory={pet.accessory}
            collarColor={pet.collar_color}
            mood={mood}
            bouncing={bouncing}
            className="h-36 w-44 transition-transform duration-150 group-active:scale-95 sm:h-40 sm:w-48"
          />
        </button>

        {/* Last care activity chip */}
        <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
          {pet.last_action_by && pet.last_action_text ? (
            <>
              <strong className="text-stone-700 dark:text-stone-200">{pet.last_action_by}</strong>{' '}
              {formatRelativeTurkish(pet.last_care_at)} {pet.last_action_text}
            </>
          ) : (
            'Sevmek için köpeğin üstüne dokun! 🐾'
          )}
        </p>
      </div>

      {/* 3 Compact Stat Bars */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          { label: 'Tokluk', emoji: '🦴', val: liveStats.hunger, color: 'from-amber-400 to-orange-400' },
          { label: 'Mutluluk', emoji: '💕', val: liveStats.happiness, color: 'from-blush-400 to-rose-400' },
          { label: 'Enerji', emoji: '⚡', val: liveStats.energy, color: 'from-emerald-400 to-teal-400' },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl bg-white/75 px-2.5 py-2 ring-1 ring-stone-200/50 dark:bg-white/5 dark:ring-white/10"
          >
            <div className="flex items-center justify-between text-[10px] font-semibold text-stone-600 dark:text-stone-300">
              <span>
                {s.emoji} {s.label}
              </span>
              <span>%{s.val}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-200/80 dark:bg-white/10">
              <div
                className={`h-full origin-left rounded-full bg-gradient-to-r ${s.color} transition-transform duration-300`}
                style={{ transform: `scaleX(${s.val / 100})` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* 5 Tactile Care Buttons */}
      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {CARE_BUTTONS.map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={(e) => void handleCare(btn.id, e)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-2xl bg-white/85 py-2.5 text-stone-700 ring-1 ring-stone-200/60 transition-transform hover:bg-white active:scale-95 dark:bg-white/5 dark:text-stone-100 dark:ring-white/10 dark:hover:bg-white/10"
          >
            <span className="text-lg leading-none">{btn.emoji}</span>
            <span className="text-[10px] font-semibold">{btn.label}</span>
          </button>
        ))}
      </div>

      {/* Expandable Wardrobe & Customization Drawer */}
      {wardrobeOpen && (
        <div className="animate-tab-enter mt-4 space-y-4 rounded-3xl bg-white/80 p-4 ring-1 ring-stone-200/70 dark:bg-night-900/65 dark:ring-white/10">
          {/* Name Form */}
          <form onSubmit={handleSaveName} className="flex items-center gap-2">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={18}
              placeholder="Köpeğin adı..."
              className="glass-input flex-1 py-2 text-base sm:text-sm"
            />
            <button type="submit" disabled={saving || !nameDraft.trim()} className="btn-primary shrink-0 px-3.5 py-2 text-xs">
              <Check className="h-3.5 w-3.5" />
              Kaydet
            </button>
          </form>

          {/* Breed Selector */}
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Cins
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {PUPPY_BREEDS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => void handleCustomize({ breed: b.id as PuppyBreed })}
                  className={`flex flex-col items-center gap-0.5 rounded-2xl px-2 py-2 text-xs font-semibold transition active:scale-95 ${
                    pet.breed === b.id
                      ? 'bg-gradient-to-br from-blush-100 to-lavender-100 text-stone-900 ring-2 ring-blush-400 dark:from-blush-500/25 dark:to-lavender-500/25 dark:text-white'
                      : 'bg-white/80 text-stone-600 ring-1 ring-stone-200/60 dark:bg-white/5 dark:text-stone-300 dark:ring-white/10'
                  }`}
                >
                  <span className="text-lg leading-none">{b.emoji}</span>
                  <span className="text-[10px]">{b.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Accessory Selector (Level Unlocks) */}
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Aksesuarlar (Seviye atladıkça açılır!)
            </p>
            <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
              {PUPPY_ACCESSORIES.map((acc) => {
                const locked = levelInfo.level < acc.minLevel;
                const active = pet.accessory === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={locked}
                    onClick={() => void handleCustomize({ accessory: acc.id as PuppyAccessory })}
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      locked
                        ? 'cursor-not-allowed bg-stone-100 text-stone-400 opacity-75 dark:bg-white/5 dark:text-stone-500'
                        : active
                          ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                          : 'bg-white/85 text-stone-700 ring-1 ring-stone-200/70 dark:bg-white/5 dark:text-stone-200 dark:ring-white/10'
                    }`}
                  >
                    {locked ? <Lock className="h-3 w-3" /> : <span>{acc.emoji}</span>}
                    <span>{acc.label}</span>
                    {locked && <span className="text-[10px]">Lv {acc.minLevel}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Collar Color Swatches */}
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Tasma Rengi
            </p>
            <div className="flex flex-wrap gap-2">
              {PUPPY_COLLARS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void handleCustomize({ collar_color: c.id as PuppyCollar })}
                  className={`flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-stone-700 transition active:scale-95 dark:bg-white/5 dark:text-stone-200 ${
                    pet.collar_color === c.id ? 'ring-2 ring-stone-800 dark:ring-white' : 'ring-1 ring-stone-200/70 dark:ring-white/10'
                  }`}
                >
                  <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: c.hex }} />
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
