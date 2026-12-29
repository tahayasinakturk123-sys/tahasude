import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock, Palette, X } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { supabase } from '../lib/supabase';
import {
  computeLiveStats,
  createDefaultPet,
  fetchCouplePet,
  formatPetText,
  getPetLevelInfo,
  PUPPY_ACCESSORIES,
  PUPPY_BREEDS,
  PUPPY_COLLARS,
  PUPPY_COUPLE_ADVICE,
  PUPPY_FUN_EFFECTS,
  PUPPY_SPEECHES,
  readCachedCouplePet,
  resolveParentRoles,
  saveCouplePet,
  writeCachedCouplePet,
  type CouplePetRecord,
  type PuppyAccessory,
  type PuppyAdvice,
  type PuppyBreed,
  type PuppyCollar,
  type PuppyFunEffect,
  type PuppyMood,
} from '../lib/couplePet';
import { formatRelativeTurkish } from '../lib/dateUtils';
import { triggerConfetti, triggerFloatingHearts, triggerSparkleBurst } from '../lib/confetti';
import { sendPartnerPush } from '../lib/pushNotifications';
import { useAtmosphere } from '../lib/atmosphere';
import { PuppyAvatar } from './PuppyAvatar';

type CareAction = 'pet' | 'feed' | 'play' | 'bath' | 'sleep';

interface StageFloatItem {
  id: number;
  text: string;
  x: number;
  y: number;
  isBadge?: boolean;
}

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
  badge: string;
  particles: string[];
  speeches: string[];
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
    badge: '{self} ❤️',
    particles: ['🤍', '💕', '🥰'],
    speeches: [
      'Mrr! {self}, kulağımın arkası tam orası! 🥰',
      '{self} seni çok seviyorum! İyi ki varsın! 💕',
      'Kuyruğum senin eline değince uçuyor {self}! 🐾',
    ],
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
    badge: 'Ham hum! 🦴',
    particles: ['🦴', '🍪', '✨'],
    speeches: [
      'Ham hum! {self}’nin verdiği mama hep daha lezzetli! 🦴',
      'Teşekkürler {self}! Biraz daha büyüdüm sanki! 🌱',
      'Karnım doydu, şimdi {other} de bana sarılabilir! 💕',
    ],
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
    badge: 'Yakala! 🎾',
    particles: ['🎾', '💨', '⭐'],
    speeches: [
      'Yakalıyoooorum {self}! Hav hav! 🎾💨',
      'Oley! {self} en iyi oyun arkadaşı! 🐾',
      'Hadi {other}’yi de çağıralım, üçlü yakalamaca! 😂',
    ],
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
    badge: 'Mis gibi! 🫧',
    particles: ['🫧', '💧', '✨'],
    speeches: [
      'Mis gibi koktum {self}! Şimdi kim daha tatlı? 🫧',
      'Köpük sakalı oldum, {other} beni böyle görmeli! 😂',
      'Temiz {name} = ekstra öpücük hakkı! 💋',
    ],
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
    badge: 'zZz 🌙',
    particles: ['🌙', '💤', '⭐'],
    speeches: [
      'İyi geceler Anne & Baba... {name} rüyada sizi görüyor zZz 🌙',
      'Bir ninni söyle {self}, hemen uyurum... 😴',
      'Uyurken bile kocaman oluyorum galiba... 💤',
    ],
  },
];

function pickRandomAdvice(excludeId?: string): PuppyAdvice {
  const pool = excludeId
    ? PUPPY_COUPLE_ADVICE.filter((a) => a.id !== excludeId)
    : PUPPY_COUPLE_ADVICE;
  return pool[Math.floor(Math.random() * pool.length)] || PUPPY_COUPLE_ADVICE[0];
}

export const CouplePetCard: React.FC = () => {
  const { couple, user, mode, showToast } = useUniverse();
  const { effectiveWeather, effectivePhase } = useAtmosphere();

  const parentRoles = useMemo(
    () => resolveParentRoles(user?.display_name),
    [user?.display_name],
  );

  const [pet, setPet] = useState<CouplePetRecord | null>(() =>
    couple ? readCachedCouplePet(couple.id) || createDefaultPet(couple.id) : null,
  );
  const [mood, setMood] = useState<PuppyMood>('idle');
  const [bouncing, setBouncing] = useState(false);
  const [speech, setSpeech] = useState<string>(() => {
    const initialPet = couple ? readCachedCouplePet(couple.id) || createDefaultPet(couple.id) : null;
    const line = PUPPY_SPEECHES[Math.floor(Math.random() * PUPPY_SPEECHES.length)];
    return formatPetText(line, parentRoles, initialPet?.name || 'Tiramisu');
  });
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState<string>(() => {
    const initialPet = couple ? readCachedCouplePet(couple.id) || createDefaultPet(couple.id) : null;
    return initialPet?.name || 'Tiramisu';
  });
  const [saving, setSaving] = useState(false);

  // Floating stage burst effects (GPU transform/opacity only, capped at 8)
  const [stageEffects, setStageEffects] = useState<StageFloatItem[]>([]);

  // Advice state
  const [adviceOpen, setAdviceOpen] = useState(false);
  const [adviceBannerVisible, setAdviceBannerVisible] = useState<boolean>(() => Math.random() < 0.3);
  const [currentAdvice, setCurrentAdvice] = useState<PuppyAdvice>(() => pickRandomAdvice());

  // Instant "Send notification via Tiramisu" drawer
  const [pushDrawerOpen, setPushDrawerOpen] = useState(false);
  const [customPetMsg, setCustomPetMsg] = useState('');
  const [sendingPetMsg, setSendingPetMsg] = useState(false);

  const moodTimerRef = useRef<number | null>(null);
  const bounceTimerRef = useRef<number | null>(null);
  const floatTimersRef = useRef<number[]>([]);
  const nextFloatIdRef = useRef<number>(1);
  const lastEffectIdRef = useRef<string>('');
  const lastPushAtRef = useRef<number>(0);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<CouplePetRecord | null>(null);

  const flushPendingSave = useCallback(
    async (overridePet?: CouplePetRecord) => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const target = overridePet || pendingSaveRef.current;
      pendingSaveRef.current = null;
      if (!target) return null;
      try {
        const saved = await saveCouplePet(target, mode);
        return saved;
      } catch {
        return target;
      }
    },
    [mode],
  );

  const queueSavePet = useCallback(
    (next: CouplePetRecord, delayMs = 650) => {
      pendingSaveRef.current = next;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void flushPendingSave();
      }, delayMs);
    },
    [flushPendingSave],
  );

  useEffect(() => {
    if (!couple) return;
    let cancelled = false;
    // Sync immediately from local cache if couple changed after mount
    const cached = readCachedCouplePet(couple.id) || createDefaultPet(couple.id);
    setPet((prev) => (prev?.couple_id === couple.id ? prev : cached));
    setNameDraft((prev) => (prev ? prev : cached.name));

    fetchCouplePet(couple.id, mode)
      .then((loaded) => {
        if (cancelled) return;
        setPet(loaded);
        setNameDraft(loaded.name);
      })
      .catch(() => {
        if (!cancelled) {
          setPet((prev) => prev || cached);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [couple, mode]);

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
          // Ignore older incoming updates if a local save is queued
          if (pendingSaveRef.current && incoming.xp < pendingSaveRef.current.xp) return;
          writeCachedCouplePet(incoming);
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
      floatTimersRef.current.forEach((t) => window.clearTimeout(t));
      floatTimersRef.current = [];
      if (pendingSaveRef.current) {
        void saveCouplePet(pendingSaveRef.current, mode);
        pendingSaveRef.current = null;
      }
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [mode]);

  const currentPet = couple ? pet ?? (readCachedCouplePet(couple.id) || createDefaultPet(couple.id)) : null;
  if (!couple || !currentPet) return null;

  const liveStats = computeLiveStats(currentPet);
  const levelInfo = getPetLevelInfo(currentPet.xp);

  const spawnStageBurst = (particles: string[], badgeText?: string) => {
    const newItems: StageFloatItem[] = [];
    const count = Math.min(4, particles.length);
    for (let i = 0; i < count; i++) {
      const id = nextFloatIdRef.current++;
      const slot = count === 1 ? 50 : 18 + (i * 64) / Math.max(1, count - 1);
      newItems.push({
        id,
        text: particles[i],
        x: Math.max(14, Math.min(86, slot + (Math.random() * 8 - 4))),
        y: 34 + Math.random() * 28,
      });
    }
    if (badgeText) {
      newItems.push({
        id: nextFloatIdRef.current++,
        text: badgeText,
        x: 50 + (Math.random() * 14 - 7),
        y: 26,
        isBadge: true,
      });
    }

    setStageEffects((prev) => [...prev, ...newItems].slice(-8));
    const ids = new Set(newItems.map((i) => i.id));
    const timer = window.setTimeout(() => {
      setStageEffects((prev) => prev.filter((item) => !ids.has(item.id)));
      floatTimersRef.current = floatTimersRef.current.filter((t) => t !== timer);
    }, 1550);
    floatTimersRef.current.push(timer);
  };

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

  const maybeNotifyLevelUp = (prevXp: number, nextXp: number, petName: string) => {
    const prevInfo = getPetLevelInfo(prevXp);
    const nextInfo = getPetLevelInfo(nextXp);
    if (nextInfo.level > prevInfo.level) {
      triggerConfetti(2600);
      showToast(
        `🎉 ${petName} büyüdü ve Seviye ${nextInfo.level} oldu! (${nextInfo.sizeCm} cm · ${nextInfo.stageLabel})`,
        'romantic',
      );
    }
  };

  const toDear = parentRoles.self === 'Baba' ? 'Annecim' : 'Babacım';
  const fromMy = parentRoles.self === 'Baba' ? 'babam' : 'annem';
  const fromWith = parentRoles.self === 'Baba' ? 'babamla' : 'annemle';

  const maybeSendPush = (petName: string, actionText: string) => {
    const now = Date.now();
    if (mode === 'supabase' && now - lastPushAtRef.current > 600_000) {
      lastPushAtRef.current = now;
      void sendPartnerPush(couple.id, {
        title: `${petName} çok mutlu! 🐾`,
        body: `${toDear}, ${fromMy} az önce benimle ilgilendi (${actionText})`,
        tag: 'tahasude-pet',
      });
    }
  };

  const handleCare = async (action: CareAction, e?: React.MouseEvent<HTMLElement>) => {
    const def = CARE_BUTTONS.find((b) => b.id === action)!;
    const formattedSpeech = formatPetText(
      def.speeches[Math.floor(Math.random() * def.speeches.length)],
      parentRoles,
      currentPet.name,
    );
    triggerAnimation(def.mood, action === 'sleep' ? 3600 : 2500);
    setSpeech(formattedSpeech);
    spawnStageBurst(def.particles, formatPetText(def.badge, parentRoles, currentPet.name));

    if (e) {
      if (action === 'pet' || action === 'feed') triggerFloatingHearts(e.clientX, e.clientY);
      else triggerSparkleBurst(e.clientX, e.clientY);
    }

    const updated: CouplePetRecord = {
      ...currentPet,
      xp: currentPet.xp + def.xpGain,
      hunger: clampStat(liveStats.hunger + def.hungerDelta),
      happiness: clampStat(liveStats.happiness + def.happinessDelta),
      energy: clampStat(liveStats.energy + def.energyDelta),
      last_action_by: user?.display_name || parentRoles.selfName,
      last_action_text: def.actionText,
      last_care_at: new Date().toISOString(),
    };

    setPet(updated);
    maybeNotifyLevelUp(currentPet.xp, updated.xp, updated.name);
    queueSavePet(updated, 500);
    maybeSendPush(updated.name, def.actionText);
  };

  const runFunEffect = (
    effect: PuppyFunEffect,
    xpOverride?: number,
    e?: React.MouseEvent<HTMLElement>,
  ) => {
    lastEffectIdRef.current = effect.id;
    const line = formatPetText(effect.speech, parentRoles, currentPet.name);
    const badge = formatPetText(effect.badge, parentRoles, currentPet.name);
    const actionText = formatPetText(effect.actionText, parentRoles, currentPet.name);
    const gain = xpOverride ?? effect.xpGain;

    triggerAnimation(effect.mood, effect.mood === 'zoomies' || effect.mood === 'dance' ? 2800 : 2400);
    setSpeech(line);
    spawnStageBurst(effect.particles, badge);

    if (e) {
      if (effect.mood === 'love' || effect.mood === 'kiss') {
        triggerFloatingHearts(e.clientX, e.clientY);
      } else {
        triggerSparkleBurst(e.clientX, e.clientY);
      }
    }

    const updated: CouplePetRecord = {
      ...currentPet,
      xp: currentPet.xp + gain,
      happiness: clampStat(liveStats.happiness + 6),
      last_action_by: user?.display_name || parentRoles.selfName,
      last_action_text: actionText,
      last_care_at: new Date().toISOString(),
    };

    setPet(updated);
    maybeNotifyLevelUp(currentPet.xp, updated.xp, updated.name);
    queueSavePet(updated, 700);
    maybeSendPush(updated.name, actionText);
  };

  const pickEffect = (filter?: (fx: PuppyFunEffect) => boolean): PuppyFunEffect => {
    const base = filter ? PUPPY_FUN_EFFECTS.filter(filter) : PUPPY_FUN_EFFECTS;
    const nonRepeat = base.filter((fx) => fx.id !== lastEffectIdRef.current);
    const pool = nonRepeat.length > 0 ? nonRepeat : base.length > 0 ? base : PUPPY_FUN_EFFECTS;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const handlePuppyTap = (e: React.MouseEvent<HTMLElement>) => {
    const fx = pickEffect();
    runFunEffect(fx, 4, e);
  };

  const handleToggleAdvice = () => {
    setAdviceBannerVisible(false);
    setAdviceOpen((prev) => {
      const next = !prev;
      if (next) {
        triggerAnimation('advice', 2800);
        setSpeech(
          formatPetText(
            '💡 {self}, {other} ile bugün şunu yapın bence!',
            parentRoles,
            currentPet.name,
          ),
        );
        spawnStageBurst(['💡', '✨', '💕'], 'Tavsiye! 💡');
      }
      return next;
    });
  };

  const handleShuffleAdvice = () => {
    const next = pickRandomAdvice(currentAdvice.id);
    setCurrentAdvice(next);
    triggerAnimation('advice', 2400);
    spawnStageBurst(['🎲', '💡', '✨'], next.category);
  };

  const handleCompleteAdvice = async (e: React.MouseEvent<HTMLElement>) => {
    triggerConfetti(2200);
    triggerFloatingHearts(e.clientX, e.clientY);
    triggerAnimation('love', 3000);
    const msg = formatPetText(
      'Aferin {self} & {other}! Birlikte yaptınız, ben de biraz daha büyüdüm! 🐾💕',
      parentRoles,
      currentPet.name,
    );
    setSpeech(msg);
    spawnStageBurst(['🎉', '💖', '🐾', '✨'], '+15 XP! 🌟');

    const updated: CouplePetRecord = {
      ...currentPet,
      xp: currentPet.xp + 15,
      happiness: clampStat(liveStats.happiness + 15),
      last_action_by: user?.display_name || parentRoles.selfName,
      last_action_text: 'tavsiyemi yaptı 🎉',
      last_care_at: new Date().toISOString(),
    };
    setPet(updated);
    maybeNotifyLevelUp(currentPet.xp, updated.xp, updated.name);
    showToast(`🎉 +15 XP! ${updated.name} gururla büyüyor!`, 'romantic');
    const saved = await flushPendingSave(updated);
    if (saved) setPet(saved);

    window.setTimeout(() => {
      setCurrentAdvice((prev) => pickRandomAdvice(prev.id));
    }, 900);
  };

  const handleSendPetMessage = async (text: string, e?: React.MouseEvent<HTMLElement>) => {
    const clean = text.trim().slice(0, 160);
    if (!clean || sendingPetMsg || mode !== 'supabase') return;
    setSendingPetMsg(true);
    try {
      await sendPartnerPush(couple.id, {
        title: `${currentPet.name} 🐾`,
        body: clean,
        tag: 'tahasude-pet-msg',
      });
      if (e) triggerFloatingHearts(e.clientX, e.clientY);
      triggerAnimation('kiss', 2200);
      setSpeech(formatPetText(`💌 {other}’ye bildirimini uçurdum {self}!`, parentRoles, currentPet.name));
      spawnStageBurst(['💌', '🐾', '💕'], 'Gönderildi!');
      showToast(`${parentRoles.otherName}’ye ${currentPet.name}’dan bildirim gitti! 🐾`, 'romantic');
      setCustomPetMsg('');
      setPushDrawerOpen(false);
    } finally {
      setSendingPetMsg(false);
    }
  };

  const petPushPresets = [
    `${toDear}, ${fromMy} bana bakıp seni sayıklıyor, gel kurtar beni 😂🐾`,
    `${toDear}, ${fromMy} seni çok özlemiş hemen yaz diyor! 🥹💕`,
    `${toDear}, ${fromMy} benden sana kocaman sulu öpücük yolladı! Muah 💋`,
    `${toDear}, ${fromMy} diyor ki bugün kahve/tatlı randevusu var mı? ☕🍰`,
    `${toDear}, ${fromWith} 1 el oyun oynayalım mı? Kuyruğum hazır! 🎾`,
    `${toDear}, ${fromMy} seni çok seviyor ben de ikinizi çok seviyorum 💕`,
  ];

  const handleCustomize = async (
    patch: Partial<Pick<CouplePetRecord, 'name' | 'breed' | 'accessory' | 'collar_color'>>,
    toastMsg?: string,
  ) => {
    if (saving) return;
    setSaving(true);
    try {
      const next: CouplePetRecord = {
        ...currentPet,
        ...patch,
        last_action_by: user?.display_name || parentRoles.selfName,
        last_action_text: toastMsg ? 'yeni tarz yaptı ✨' : currentPet.last_action_text,
      };
      setPet(next);
      triggerAnimation('happy', 1800);
      const saved = await flushPendingSave(next);
      if (saved) setPet(saved);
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

  const funButtons = [
    {
      id: 'kiss',
      emoji: '😘',
      label: 'Öpücük',
      onClick: (e: React.MouseEvent<HTMLElement>) =>
        runFunEffect(pickEffect((fx) => fx.mood === 'kiss' || fx.mood === 'love'), undefined, e),
    },
    {
      id: 'dance',
      emoji: '💃',
      label: 'Dans',
      onClick: (e: React.MouseEvent<HTMLElement>) =>
        runFunEffect(pickEffect((fx) => fx.mood === 'dance'), undefined, e),
    },
    {
      id: 'spin',
      emoji: '🌀',
      label: 'Takla',
      onClick: (e: React.MouseEvent<HTMLElement>) =>
        runFunEffect(pickEffect((fx) => fx.mood === 'spin'), undefined, e),
    },
    {
      id: 'surprise',
      emoji: '✨',
      label: 'Sürpriz',
      onClick: (e: React.MouseEvent<HTMLElement>) => runFunEffect(pickEffect(), undefined, e),
    },
    {
      id: 'advice',
      emoji: '💡',
      label: 'Tavsiye',
      active: adviceOpen,
      onClick: handleToggleAdvice,
    },
  ];

  return (
    <section className="glass-card overflow-hidden p-4 sm:p-5">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="font-display text-2xl font-bold leading-none text-stone-900 dark:text-white">
              {currentPet.name}
            </h2>
            <span className="pill-badge bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
              Lv {levelInfo.level} · {levelInfo.stageLabel}
            </span>
            <span className="pill-badge bg-emerald-100/90 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
              📏 {levelInfo.sizeCm} cm
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-stone-200/80 dark:bg-white/10">
              <div
                className="h-full origin-left rounded-full bg-gradient-to-r from-amber-400 to-blush-400 transition-transform duration-300"
                style={{ transform: `scaleX(${levelInfo.progressPct / 100})` }}
              />
            </div>
            <span className="text-[10px] font-semibold text-stone-500 dark:text-stone-400">
              {levelInfo.isMaxStage
                ? `${levelInfo.currentXp} XP · Max Boyut 💫`
                : `${levelInfo.currentXp}/${levelInfo.nextXp} XP · Büyümesine ${levelInfo.remainingXp} XP 🌱`}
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

      {/* Cozy Weather-Reactive Pastel Stage */}
      <div
        className={`relative mt-3 flex min-h-[212px] flex-col items-center justify-between overflow-hidden rounded-3xl bg-gradient-to-b px-3 pb-3 pt-3.5 ring-1 ring-white/80 dark:ring-white/10 ${
          effectiveWeather === 'rain' || effectiveWeather === 'storm'
            ? 'from-sky-100/90 via-cream-50/90 to-emerald-50/75 dark:from-slate-900/80 dark:via-night-900/75 dark:to-indigo-950/50'
            : effectiveWeather === 'snow'
              ? 'from-indigo-50/90 via-white/95 to-emerald-50/70 dark:from-slate-800/75 dark:via-night-900/75 dark:to-purple-950/45'
              : effectivePhase === 'sunset'
                ? 'from-rose-100/85 via-amber-50/85 to-emerald-50/70 dark:from-rose-950/55 dark:via-night-900/75 dark:to-purple-950/45'
                : effectivePhase === 'night'
                  ? 'from-indigo-100/85 via-lavender-50/85 to-emerald-50/65 dark:from-indigo-950/75 dark:via-night-900/75 dark:to-purple-950/55'
                  : 'from-sky-50/90 via-cream-50/90 to-emerald-50/75 dark:from-indigo-950/60 dark:via-night-900/70 dark:to-purple-950/45'
        }`}
      >
        {/* Weather-reactive corner sky icons (zero extra DOM nodes) */}
        <span className="pointer-events-none absolute left-4 top-3 text-base opacity-70" aria-hidden="true">
          {effectiveWeather === 'rain' || effectiveWeather === 'storm'
            ? '🌧️'
            : effectiveWeather === 'snow'
              ? '❄️'
              : effectivePhase === 'night'
                ? '🌙'
                : effectivePhase === 'sunset'
                  ? '🌇'
                  : effectiveWeather === 'clear'
                    ? '☀️'
                    : '☁️'}
        </span>
        <span className="pointer-events-none absolute right-5 top-4 text-xs opacity-70" aria-hidden="true">
          {effectiveWeather === 'rain' || effectiveWeather === 'storm'
            ? '💧'
            : effectiveWeather === 'snow'
              ? '☃️'
              : '✨'}
        </span>

        {/* Floating GPU Stage Sticker / Phrase Bursts */}
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true">
          {stageEffects.map((item) => (
            <span
              key={item.id}
              className={`animate-puppy-stage-float absolute -translate-x-1/2 select-none ${
                item.isBadge
                  ? 'whitespace-nowrap rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-blush-600 shadow-sm ring-1 ring-blush-200/80 dark:bg-night-800/95 dark:text-blush-200 dark:ring-white/15'
                  : 'text-2xl drop-shadow-sm'
              }`}
              style={{ left: `${item.x}%`, top: `${item.y}%` }}
            >
              {item.text}
            </span>
          ))}
        </div>

        {/* Speech Bubble */}
        <div
          key={speech}
          className="animate-tab-enter relative z-10 mb-1 max-w-[280px] rounded-2xl bg-white/95 px-3.5 py-1.5 text-center text-xs font-medium leading-snug text-stone-700 shadow-sm ring-1 ring-blush-100/80 dark:bg-night-800/95 dark:text-stone-100 dark:ring-white/10"
        >
          {speech}
          <span
            className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-white/95 ring-b ring-r ring-blush-100/80 dark:bg-night-800/95 dark:ring-white/10"
            aria-hidden="true"
          />
        </div>

        {/* Clickable Interactive Puppy with Visible Growth Scale */}
        <button
          type="button"
          onClick={handlePuppyTap}
          className="group relative z-10 mt-1 cursor-pointer focus:outline-none"
          aria-label={`${currentPet.name}’ye dokun ve sürpriz efekt gör`}
          title="Sürpriz efekt için dokun!"
        >
          <div
            className="origin-bottom transition-transform duration-700 ease-out"
            style={{ transform: `scale(${levelInfo.scale})` }}
          >
            <PuppyAvatar
              breed={currentPet.breed}
              accessory={currentPet.accessory}
              collarColor={currentPet.collar_color}
              mood={mood}
              bouncing={bouncing}
              level={levelInfo.level}
              className="h-32 w-40 transition-transform duration-150 group-active:scale-95 sm:h-36 sm:w-44"
            />
          </div>
        </button>

        {/* Last care activity chip */}
        <p className="relative z-10 mt-1 text-[11px] font-medium text-stone-500 dark:text-stone-400">
          {currentPet.last_action_by && currentPet.last_action_text ? (
            <>
              <strong className="text-stone-700 dark:text-stone-200">{currentPet.last_action_by}</strong>{' '}
              {formatRelativeTurkish(currentPet.last_care_at)} {currentPet.last_action_text}
            </>
          ) : (
            `Sürpriz efekt için ${currentPet.name}’ye dokun! 🐾`
          )}
        </p>
      </div>

      {/* Subtle Spontaneous Advice Banner */}
      {adviceBannerVisible && !adviceOpen && (
        <button
          type="button"
          onClick={handleToggleAdvice}
          className="animate-tab-enter mt-2.5 flex w-full items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-amber-50/95 via-cream-50 to-blush-50/90 px-3.5 py-2 text-left text-xs font-semibold text-amber-900 ring-1 ring-amber-200/70 transition hover:brightness-98 active:scale-[0.99] dark:from-amber-500/15 dark:via-night-800/80 dark:to-blush-500/15 dark:text-amber-100 dark:ring-amber-400/25"
        >
          <span>💡 {currentPet.name}’nun size küçük bir tavsiyesi var!</span>
          <span className="shrink-0 text-[11px] underline decoration-amber-400/80 underline-offset-2">
            Gör
          </span>
        </button>
      )}

      {/* Tiramisu's Couple Advice Card */}
      {adviceOpen && (
        <div className="animate-tab-enter mt-3 rounded-3xl bg-gradient-to-br from-amber-50/95 via-white/95 to-blush-50/90 p-3.5 ring-1 ring-amber-200/80 dark:from-amber-500/15 dark:via-night-900/85 dark:to-blush-500/15 dark:ring-amber-300/25">
          <div className="flex items-center justify-between gap-2">
            <span className="pill-badge bg-amber-100 text-amber-800 dark:bg-amber-500/25 dark:text-amber-100">
              {currentAdvice.emoji} {currentPet.name}’nun Tavsiyesi · {currentAdvice.category}
            </span>
            <button
              type="button"
              onClick={() => setAdviceOpen(false)}
              className="rounded-full p-1 text-stone-400 transition hover:bg-stone-200/60 hover:text-stone-700 dark:hover:bg-white/10 dark:hover:text-stone-200"
              aria-label="Tavsiyeyi kapat"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-2 text-sm font-medium leading-relaxed text-stone-800 dark:text-stone-100">
            {formatPetText(currentAdvice.text, parentRoles, currentPet.name)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleShuffleAdvice}
              className="btn-secondary flex-1 justify-center px-3 py-2 text-xs"
            >
              🎲 Başka Tavsiye
            </button>
            <button
              type="button"
              onClick={(e) => void handleCompleteAdvice(e)}
              className="btn-primary flex-1 justify-center px-3 py-2 text-xs"
            >
              ✅ Yaptık! (+15 XP)
            </button>
          </div>
        </div>
      )}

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

      {/* Row 1: 5 Core Care Buttons */}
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

      {/* Row 2: 5 Fun Effect & Advice Buttons */}
      <div className="mt-1.5 grid grid-cols-5 gap-1.5">
        {funButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={btn.onClick}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 transition-transform active:scale-95 ${
              btn.active
                ? 'bg-gradient-to-br from-amber-100 to-blush-100 text-stone-900 ring-2 ring-amber-400/80 dark:from-amber-500/25 dark:to-blush-500/25 dark:text-white'
                : 'bg-blush-50/75 text-stone-700 ring-1 ring-blush-200/60 hover:bg-blush-50 dark:bg-lavender-500/10 dark:text-stone-100 dark:ring-lavender-300/20 dark:hover:bg-lavender-500/20'
            }`}
          >
            <span className="text-base leading-none">{btn.emoji}</span>
            <span className="text-[10px] font-semibold">{btn.label}</span>
          </button>
        ))}
      </div>

      {/* Compact 1-Tap "Send notification as Tiramisu" Button (Supabase mode) */}
      {mode === 'supabase' && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setPushDrawerOpen((v) => !v)}
            className={`flex w-full items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-[11px] font-semibold transition active:scale-[0.99] ${
              pushDrawerOpen
                ? 'bg-lavender-100 text-lavender-900 ring-1 ring-lavender-300 dark:bg-lavender-500/25 dark:text-lavender-100 dark:ring-lavender-300/30'
                : 'bg-white/75 text-stone-600 ring-1 ring-stone-200/60 hover:bg-white dark:bg-white/5 dark:text-stone-300 dark:ring-white/10 dark:hover:bg-white/10'
            }`}
          >
            <span>📣</span>
            <span>
              {pushDrawerOpen
                ? `${currentPet.name} bildirim panelini kapat`
                : `${parentRoles.other === 'Anne' ? 'Annecim’e' : 'Babacım’a'} ${currentPet.name}’dan Bildirim Yolla`}
            </span>
          </button>

          {pushDrawerOpen && (
            <div className="animate-tab-enter mt-2 space-y-2.5 rounded-3xl bg-white/85 p-3.5 ring-1 ring-lavender-200/70 dark:bg-night-900/70 dark:ring-white/10">
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {petPushPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={sendingPetMsg}
                    onClick={(e) => void handleSendPetMessage(preset, e)}
                    className="rounded-2xl bg-blush-50/70 px-3 py-2 text-left text-[11px] font-medium leading-snug text-stone-700 ring-1 ring-blush-200/60 transition hover:bg-blush-100/80 active:scale-[0.98] disabled:opacity-60 dark:bg-white/5 dark:text-stone-200 dark:ring-white/10 dark:hover:bg-white/10"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendPetMessage(customPetMsg);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={customPetMsg}
                  onChange={(e) => setCustomPetMsg(e.target.value)}
                  maxLength={140}
                  placeholder={`Kendi ${currentPet.name} mesajını yaz...`}
                  className="glass-input flex-1 py-2 text-base sm:text-xs"
                />
                <button
                  type="submit"
                  disabled={sendingPetMsg || !customPetMsg.trim()}
                  className="btn-primary shrink-0 px-3 py-2 text-xs"
                >
                  Gönder
                </button>
              </form>
            </div>
          )}
        </div>
      )}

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
                    currentPet.breed === b.id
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
                const active = currentPet.accessory === acc.id;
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
                    currentPet.collar_color === c.id ? 'ring-2 ring-stone-800 dark:ring-white' : 'ring-1 ring-stone-200/70 dark:ring-white/10'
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
