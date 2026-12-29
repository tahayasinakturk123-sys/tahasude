import { supabase } from './supabase';

export type PuppyBreed = 'corgi' | 'poodle' | 'golden' | 'husky';
export type PuppyAccessory = 'none' | 'bow' | 'flower' | 'scarf' | 'glasses' | 'crown' | 'halo';
export type PuppyCollar = 'blush' | 'lavender' | 'gold' | 'mint' | 'sky';
export type PuppyMood = 'idle' | 'happy' | 'eating' | 'playing' | 'bath' | 'sleepy';

export interface CouplePetRecord {
  couple_id: string;
  name: string;
  breed: PuppyBreed;
  xp: number;
  hunger: number;
  happiness: number;
  energy: number;
  accessory: PuppyAccessory;
  collar_color: PuppyCollar;
  last_action_by: string;
  last_action_text: string;
  last_care_at: string;
  updated_at: string;
}

export const PUPPY_BREEDS: Array<{
  id: PuppyBreed;
  label: string;
  emoji: string;
  furMain: string;
  furBelly: string;
  furDark: string;
  earInner: string;
  eyeColor: string;
  noseColor: string;
}> = [
  {
    id: 'corgi',
    label: 'Corgi',
    emoji: '🦊',
    furMain: '#F2B880',
    furBelly: '#FFF8EE',
    furDark: '#D98E54',
    earInner: '#F9CFD9',
    eyeColor: '#2E222F',
    noseColor: '#3C2A2E',
  },
  {
    id: 'poodle',
    label: 'Kıvırcık',
    emoji: '🐩',
    furMain: '#F7E7DA',
    furBelly: '#FFFDF9',
    furDark: '#DFC3AE',
    earInner: '#F7C9D6',
    eyeColor: '#2F2429',
    noseColor: '#4A3134',
  },
  {
    id: 'golden',
    label: 'Golden',
    emoji: '🐶',
    furMain: '#F5D08A',
    furBelly: '#FFF9E8',
    furDark: '#D8A657',
    earInner: '#F7C7BE',
    eyeColor: '#2D2118',
    noseColor: '#3C2920',
  },
  {
    id: 'husky',
    label: 'Husky',
    emoji: '🐺',
    furMain: '#C7C9D9',
    furBelly: '#FBFBFF',
    furDark: '#8E93AE',
    earInner: '#F4CBD7',
    eyeColor: '#56A3D9',
    noseColor: '#2C2E3E',
  },
];

export const PUPPY_ACCESSORIES: Array<{
  id: PuppyAccessory;
  label: string;
  emoji: string;
  minLevel: number;
}> = [
  { id: 'none', label: 'Sade', emoji: '✨', minLevel: 1 },
  { id: 'bow', label: 'Fiyonk', emoji: '🎀', minLevel: 1 },
  { id: 'flower', label: 'Papatya', emoji: '🌼', minLevel: 1 },
  { id: 'scarf', label: 'Atkı', emoji: '🧣', minLevel: 2 },
  { id: 'glasses', label: 'Gözlük', emoji: '🕶️', minLevel: 3 },
  { id: 'crown', label: 'Taç', emoji: '👑', minLevel: 4 },
  { id: 'halo', label: 'Hale', emoji: '😇', minLevel: 5 },
];

export const PUPPY_COLLARS: Array<{
  id: PuppyCollar;
  label: string;
  hex: string;
  charm: string;
}> = [
  { id: 'blush', label: 'Pembe', hex: '#EC8FB1', charm: '#FDE2EC' },
  { id: 'lavender', label: 'Lavanta', hex: '#A88EE5', charm: '#EDE6FE' },
  { id: 'gold', label: 'Bal', hex: '#EAB354', charm: '#FFF3D1' },
  { id: 'mint', label: 'Nane', hex: '#68C2A2', charm: '#DCF9EE' },
  { id: 'sky', label: 'Gökyüzü', hex: '#7BB6EA', charm: '#E0F1FF' },
];

const LEVEL_THRESHOLDS = [0, 60, 140, 250, 400, 600, 850];
const LEVEL_TITLES = [
  'Minik Yavru 🐾',
  'Oyuncu Pati 🎾',
  'Şımarık Dost 🦴',
  'Aşk Maskotu 💕',
  'Evrenin Prensi 👑',
  'Yıldız Pati ✨',
  'Efsane Yoldaş 💫',
];

export function getPetLevelInfo(xp: number): {
  level: number;
  title: string;
  progressPct: number;
  nextXp: number;
  currentXp: number;
} {
  const safeXp = Math.max(0, Math.round(xp));
  let idx = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (safeXp >= LEVEL_THRESHOLDS[i]) idx = i;
  }
  const level = idx + 1;
  const floor = LEVEL_THRESHOLDS[idx];
  const ceil = LEVEL_THRESHOLDS[idx + 1] ?? floor + 300;
  const progressPct = Math.min(100, Math.max(6, Math.round(((safeXp - floor) / (ceil - floor)) * 100)));
  return {
    level,
    title: LEVEL_TITLES[idx] || LEVEL_TITLES[LEVEL_TITLES.length - 1],
    progressPct,
    nextXp: ceil,
    currentXp: safeXp,
  };
}

export function computeLiveStats(pet: CouplePetRecord): {
  hunger: number;
  happiness: number;
  energy: number;
} {
  const last = new Date(pet.last_care_at || pet.updated_at).getTime();
  const hoursPassed = Number.isFinite(last) ? Math.max(0, (Date.now() - last) / 3_600_000) : 0;
  const clamp = (v: number) => Math.max(30, Math.min(100, Math.round(v)));
  return {
    hunger: clamp(pet.hunger - hoursPassed * 2.5),
    happiness: clamp(pet.happiness - hoursPassed * 2.0),
    energy: clamp(pet.energy - hoursPassed * 1.5),
  };
}

export const PUPPY_SPEECHES: string[] = [
  'Hav! Bugün Taha’yı mı Asude’yi mi daha çok sevdim acaba? 🐾',
  'Kuyruğum siz gelince otomatik hızlanıyor 💕',
  'Bir kemik daha ver, sırrınızı kimseye söylemem 🦴',
  'Bence bugün birbirinize ekstra sarılın! 🤍',
  'İkinizin enerjisi bana mama gibi geliyor ✨',
  'Şu an tam göbek sevme havasındayım! 🥰',
  'Taha mı Asude mi daha çok şımartıyor beni? 👑',
  'Bugün yeni bir anı yazdınız mı bakalım? 📖',
  'Hav hav! Birlikte oyun oynama zamanı 🎾',
  'Sizi yan yana görünce patilerim uçuyor 💨',
  'Bir öpücük de benim burnuma konsun mu? 😘',
  'En sevdiğim ses: sizin gülüşünüz! 🌸',
  'Beni biraz sev, hemen seviye atlayayım! ⭐',
  'Akşam yürüyüşünde ben de gelebilir miyim? 🌙',
  'Karnım tok, kalbim sizinle dolu 💗',
  'Dışarıda yağmur yağsa bile burada hep güneş var ☀️',
  'Yeni aksesuarımı nasıl buldunuz? Çok havalıyım 😎',
  'Bugün {partner}’e minik bir iltifat ettin mi? 💌',
  'Pati veriyorum: 🤝 sonsuza dek sizinleyim!',
  'Uykum geldi ama sizi izlemek daha güzel 😴',
  'Aşkınızdan daha tatlı sadece ödül maması olabilir 🍪',
  '20 Ocak’tan beri benim en sevdiğim hikâye sizsiniz! 💫',
  'Bir tık daha sevgi, bir tık daha mutluluk 🎀',
  'Hav! Şarkıyı Bil’de Tarkan çıkarsa dans ederim 🎶',
];

export function createDefaultPet(coupleId: string): CouplePetRecord {
  const now = new Date().toISOString();
  return {
    couple_id: coupleId,
    name: 'Tiramisu',
    breed: 'corgi',
    xp: 20,
    hunger: 85,
    happiness: 90,
    energy: 85,
    accessory: 'bow',
    collar_color: 'blush',
    last_action_by: '',
    last_action_text: '',
    last_care_at: now,
    updated_at: now,
  };
}

function localKey(coupleId: string): string {
  return `olu_couple_pet_${coupleId}`;
}

export async function fetchCouplePet(
  coupleId: string,
  mode: 'supabase' | 'local',
): Promise<CouplePetRecord> {
  if (mode === 'supabase' && supabase) {
    const { data, error } = await supabase
      .from('couple_pets')
      .select('*')
      .eq('couple_id', coupleId)
      .maybeSingle();
    if (!error && data) {
      return data as CouplePetRecord;
    }
    const fresh = createDefaultPet(coupleId);
    const { data: inserted } = await supabase
      .from('couple_pets')
      .upsert(fresh, { onConflict: 'couple_id' })
      .select('*')
      .maybeSingle();
    return (inserted as CouplePetRecord) || fresh;
  }

  try {
    const raw = localStorage.getItem(localKey(coupleId));
    if (raw) return JSON.parse(raw) as CouplePetRecord;
  } catch {
    // ignore
  }
  const fresh = createDefaultPet(coupleId);
  try {
    localStorage.setItem(localKey(coupleId), JSON.stringify(fresh));
  } catch {
    // ignore
  }
  return fresh;
}

export async function saveCouplePet(
  pet: CouplePetRecord,
  mode: 'supabase' | 'local',
): Promise<CouplePetRecord> {
  const next: CouplePetRecord = {
    ...pet,
    updated_at: new Date().toISOString(),
  };

  if (mode === 'supabase' && supabase) {
    const { data, error } = await supabase
      .from('couple_pets')
      .upsert(next, { onConflict: 'couple_id' })
      .select('*')
      .single();
    if (!error && data) return data as CouplePetRecord;
  }

  try {
    localStorage.setItem(localKey(pet.couple_id), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
