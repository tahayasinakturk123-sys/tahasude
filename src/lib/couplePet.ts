import { supabase } from './supabase';

export type PuppyBreed = 'corgi' | 'poodle' | 'golden' | 'husky';
export type PuppyAccessory = 'none' | 'bow' | 'flower' | 'scarf' | 'glasses' | 'crown' | 'halo';
export type PuppyCollar = 'blush' | 'lavender' | 'gold' | 'mint' | 'sky';
export type PuppyMood =
  | 'idle'
  | 'happy'
  | 'eating'
  | 'playing'
  | 'bath'
  | 'sleepy'
  | 'kiss'
  | 'dance'
  | 'spin'
  | 'beg'
  | 'love'
  | 'giggle'
  | 'zoomies'
  | 'advice';

export interface ParentRoles {
  self: 'Baba' | 'Anne';
  other: 'Anne' | 'Baba';
  selfName: string;
  otherName: string;
}

export function resolveParentRoles(displayName?: string): ParentRoles {
  const isTaha = (displayName || '').trim().toLocaleLowerCase('tr-TR') === 'taha';
  return isTaha
    ? { self: 'Baba', other: 'Anne', selfName: 'Taha', otherName: 'Asude' }
    : { self: 'Anne', other: 'Baba', selfName: 'Asude', otherName: 'Taha' };
}

export function formatPetText(template: string, roles: ParentRoles, petName = 'Tiramisu'): string {
  return template
    .replace(/\{self\}/g, roles.self)
    .replace(/\{other\}/g, roles.other)
    .replace(/\{selfName\}/g, roles.selfName)
    .replace(/\{otherName\}/g, roles.otherName)
    .replace(/\{partner\}/g, roles.otherName)
    .replace(/\{name\}/g, petName);
}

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
const LEVEL_SCALES = [0.78, 0.88, 0.98, 1.08, 1.16, 1.24, 1.30];
const LEVEL_TITLES = [
  'Minik Yavru 🐾',
  'Oyuncu Pati 🎾',
  'Şımarık Dost 🦴',
  'Aşk Maskotu 💕',
  'Evrenin Prensi 👑',
  'Yıldız Pati ✨',
  'Efsane Yoldaş 💫',
];
const STAGE_LABELS = [
  'Minik Bebek 🍼',
  'Büyüyen Yavru 🐾',
  'Tombiş Genç 🎾',
  'Kocaman Dost 🦴',
  'Pofuduk Dev 👑',
  'Yıldız Tosun ✨',
  'Evrenin Dev Kralı 💫',
];

export function getPetLevelInfo(xp: number): {
  level: number;
  title: string;
  stageLabel: string;
  scale: number;
  sizeCm: number;
  remainingXp: number;
  isMaxStage: boolean;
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
  const isMaxStage = idx === LEVEL_THRESHOLDS.length - 1;
  const ceil = LEVEL_THRESHOLDS[idx + 1] ?? floor + 300;
  const ratio = Math.min(1, Math.max(0, (safeXp - floor) / (ceil - floor)));
  const progressPct = isMaxStage ? 100 : Math.min(100, Math.max(6, Math.round(ratio * 100)));

  const startScale = LEVEL_SCALES[idx];
  const endScale = LEVEL_SCALES[idx + 1] ?? 1.30;
  const scale = Number((startScale + (endScale - startScale) * (isMaxStage ? 1 : ratio)).toFixed(3));
  const sizeCm = Math.round(22 + (scale - 0.78) * 96);
  const remainingXp = isMaxStage ? 0 : Math.max(0, ceil - safeXp);

  return {
    level,
    title: LEVEL_TITLES[idx] || LEVEL_TITLES[LEVEL_TITLES.length - 1],
    stageLabel: STAGE_LABELS[idx] || STAGE_LABELS[STAGE_LABELS.length - 1],
    scale,
    sizeCm,
    remainingXp,
    isMaxStage,
    progressPct,
    nextXp: ceil,
    currentXp: safeXp,
  };
}

export interface PuppyFunEffect {
  id: string;
  mood: PuppyMood;
  badge: string;
  particles: string[];
  speech: string;
  actionText: string;
  xpGain: number;
}

export const PUPPY_FUN_EFFECTS: PuppyFunEffect[] = [
  {
    id: 'love-parent',
    mood: 'love',
    badge: '{self} ❤️',
    particles: ['💖', '💕', '🥰', '✨'],
    speech: '{self} seni çok seviyorum! Dünyanın en iyi {self}’si sensin! 💕',
    actionText: 'sevgisini ilan etti 💕',
    xpGain: 6,
  },
  {
    id: 'miss-parent',
    mood: 'beg',
    badge: 'Özledim 🥹',
    particles: ['🥹', '💗', '🤗', '🐾'],
    speech: '{self} seni çok özledim, hemen gel kocaman sarıl bana! 🥹',
    actionText: 'özlediğini söyledi 🥹',
    xpGain: 6,
  },
  {
    id: 'sloppy-kiss',
    mood: 'kiss',
    badge: 'Muah! 💋',
    particles: ['💋', '😘', '💕', '✨'],
    speech: 'Muah! {self}, burnunun ucundan sulu öpücük! 💋',
    actionText: 'sulu öpücük verdi 💋',
    xpGain: 6,
  },
  {
    id: 'family-love',
    mood: 'love',
    badge: 'Ailem 💕',
    particles: ['💖', '🐶', '👑', '✨'],
    speech: 'Anne + Baba = en tatlı çift, ben de en şanslı {name}! 👨‍👩‍🐶💖',
    actionText: 'ailesini övdü 💖',
    xpGain: 7,
  },
  {
    id: 'belly-giggle',
    mood: 'giggle',
    badge: 'Hihihi 😂',
    particles: ['😂', '🤣', '✨', '🐾'],
    speech: 'Hihihi! {self} dur göbeğim gıdıklanıyor, {other}’ye şikayet ederim! 😂',
    actionText: 'gıdıklanıp güldü 😂',
    xpGain: 5,
  },
  {
    id: 'olympic-spin',
    mood: 'spin',
    badge: 'Takla! 🌀',
    particles: ['🌀', '🏅', '🌟', '💫'],
    speech: 'Vuuuuu! {self} gördün mü olimpik {name} taklasını?! 🌀🏅',
    actionText: 'olimpik takla attı 🌀',
    xpGain: 7,
  },
  {
    id: 'helicopter-dance',
    mood: 'dance',
    badge: 'Parti! 🎵',
    particles: ['🎶', '💃', '✨', '🎉'],
    speech: '🎶 {self} geldi! Kuyruk helikopter modu açıldı, dans edelim! 💃',
    actionText: 'kuyruk dansı yaptı 💃',
    xpGain: 7,
  },
  {
    id: 'zoomies-find-other',
    mood: 'zoomies',
    badge: 'Vııın! 💨',
    particles: ['💨', '⚡', '🐾', '😂'],
    speech: 'Vııın! {other}’yi aramaya çıkıyorum, beni kimse tutamaz! 💨🐾',
    actionText: 'evde turboya taktı 💨',
    xpGain: 6,
  },
  {
    id: 'secret-gossip',
    mood: 'giggle',
    badge: 'Sır 🤫',
    particles: ['🤫', '💌', '🤭', '💕'],
    speech: '🤫 {self} gel kulağına diyeyim: {other} seni bugün çok düşünmüş!',
    actionText: 'kulaktan sır verdi 🤫',
    xpGain: 6,
  },
  {
    id: 'treat-blackmail',
    mood: 'beg',
    badge: 'Lütfen 🥺',
    particles: ['🥺', '🦴', '✨', '😂'],
    speech: '🥺 {self}… bir kemik daha vermezsen {other}’ye "bana bakmadı" derim!',
    actionText: 'ödül maması istedi 🥺',
    xpGain: 5,
  },
  {
    id: 'tiramisu-pun',
    mood: 'kiss',
    badge: 'Tiramisu 🍰',
    particles: ['🍰', '☕', '💋', '😂'],
    speech: '🍰 Adım {name} diye beni yemeye kalkma {self}, sadece öpebilirsin! 💋',
    actionText: 'tatlı şakası yaptı 🍰',
    xpGain: 6,
  },
  {
    id: 'playful-jealous',
    mood: 'beg',
    badge: 'Kıskandım 😤',
    particles: ['😤', '💕', '🤗', '🐾'],
    speech: '😤 {self}, {other}’yi benden daha mı çok seviyorsun?! İkiniz de aynı anda sarılın!',
    actionText: 'tatlı kıskançlık yaptı 😤',
    xpGain: 6,
  },
  {
    id: 'paw-promise',
    mood: 'happy',
    badge: 'Pati! 🤝',
    particles: ['🤝', '🐾', '💗', '⭐'],
    speech: '🤝 Pati veriyorum {self}! Sonsuza kadar sizin minik şahidinizim!',
    actionText: 'pati sözü verdi 🤝',
    xpGain: 6,
  },
  {
    id: 'energy-radar',
    mood: 'love',
    badge: 'Aşk ✨',
    particles: ['🌙', '✨', '💖', '💫'],
    speech: '🌙 {self}, {other}’nin güzel enerjisi buraya kadar geldi, kuyruğum durmuyor! ✨',
    actionText: 'aşk radarı açtı ✨',
    xpGain: 6,
  },
  {
    id: 'royal-greeting',
    mood: 'dance',
    badge: 'Hoş Geldin 👑',
    particles: ['👑', '🎉', '💋', '✨'],
    speech: '👑 {self} hazretleri hoş geldiniz! {name} hizmetinizde, önce 5 öpücük!',
    actionText: 'kraliyet selamı verdi 👑',
    xpGain: 7,
  },
  {
    id: 'smile-now',
    mood: 'love',
    badge: 'Gülümse 🥰',
    particles: ['🥰', '🌸', '💕', '☀️'],
    speech: '🤗 {self}, şimdi ekrana bakıp kocaman gülümse — {other} de seni çok seviyor!',
    actionText: 'gülümsetti 🥰',
    xpGain: 6,
  },
  {
    id: 'action-movie',
    mood: 'spin',
    badge: 'Şov! 🌟',
    particles: ['🎬', '🌟', '💥', '✨'],
    speech: '🎬 {self} bu sahneyi kaydet: {name} zıpladı, kalpler havaya uçtu! ✨',
    actionText: 'mini şov yaptı 🎬',
    xpGain: 7,
  },
  {
    id: 'message-carrier',
    mood: 'kiss',
    badge: 'Selam 💌',
    particles: ['💌', '😘', '🕊️', '💕'],
    speech: '💌 {self}, {other}’ye benden selam söyle; "{name} sizi çok seviyor" de!',
    actionText: 'selam yolladı 💌',
    xpGain: 6,
  },
  {
    id: 'miss-other',
    mood: 'beg',
    badge: 'Hani {other}? 🥹',
    particles: ['🥹', '🔍', '💕', '🐾'],
    speech: '{self}, {other} nerede kaldı? İkinizi aynı anda görünce iki kat büyüyorum! 🥹',
    actionText: '{other}’yi sordu 🥹',
    xpGain: 5,
  },
  {
    id: 'tickle-war',
    mood: 'giggle',
    badge: 'Gıdı gıdı! 🤣',
    particles: ['🤣', '💨', '🐾', '😂'],
    speech: 'Eğer {other}’yi gıdıklarsan ben de havlayıp destek veririm {self}! 🤣',
    actionText: 'kahkaha attı 🤣',
    xpGain: 5,
  },
];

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
  '{self} seni çok seviyorum! İyi ki benim {self}’msin! 🐾',
  '{self} seni çok özledim, hemen gel biraz sev beni! 🥹',
  'Hav! Bugün Baba’yı mı Anne’yi mi daha çok sevdim acaba? 🤔💕',
  'Anne + Baba = dünyanın en tatlı çifti! 💖',
  'Kuyruğum {self} gelince otomatik hızlanıyor 💕',
  'Bir kemik daha ver {self}, sırrınızı kimseye söylemem 🦴',
  'Bence bugün {other}’ye ekstra kocaman sarılın! 🤍',
  'İkinizin enerjisi bana mama gibi geliyor ✨',
  'Şu an tam göbek sevme havasındayım {self}! 🥰',
  'Baba mı Anne mi daha çok şımartıyor beni? 👑',
  'Bugün yeni bir anı yazdınız mı bakalım? 📖',
  'Hav hav! {self}, oyun oynama zamanı 🎾',
  'Sizi yan yana görünce patilerim uçuyor 💨',
  'Bir öpücük de benim burnuma konsun mu {self}? 😘',
  'En sevdiğim ses: Anne ile Baba’nın gülüşü! 🌸',
  'Beni biraz sev, hemen daha da büyüyeyim! 🌱',
  'Akşam yürüyüşünde ben de gelebilir miyim? 🌙',
  'Karnım tok, kalbim sizinle dolu 💗',
  'Dışarıda yağmur yağsa bile burada hep güneş var ☀️',
  'Yeni aksesuarımı nasıl buldun {self}? Çok havalıyım 😎',
  'Bugün {other}’ye minik bir iltifat ettin mi? 💌',
  'Pati veriyorum: 🤝 sonsuza dek sizinleyim!',
  'Uykum geldi ama sizi izlemek daha güzel 😴',
  'Aşkınızdan daha tatlı sadece ödül maması olabilir 🍪',
  '20 Ocak’tan beri benim en sevdiğim hikâye sizsiniz! 💫',
  'Bir tık daha sevgi, bir tık daha mutluluk 🎀',
  'Hav! Şarkıyı Bil’de Tarkan çıkarsa dans ederim 🎶',
  'Adım {name} diye beni yemeye kalkma {self}, şimdilik sadece sev! 🍰',
  'Az önce {other} bana senin çok tatlı olduğunu söyledi! 🤫',
  'Kocaman olunca ikinizi de sırtıma alırım söz! 🐕',
  'Günün tavsiyesini görmek için 💡 Tavsiye butonuna tıkla!',
  'Baba seni seviyorum! Anne seni seviyorum! İkinize de hav! 💕',
  '{self}, su içtin mi? Tiramisu kontrol ediyor! 💧',
  'Bugün bir selfie çekin de galeriye koyun, beni de çizin! 📸',
  'Sıkılırsan üstüme dokun, sana takla atayım! 🌀',
  'Sana çok gizli bir bilgi: {other} seni çooook özlemiş! 🥹',
  'Birlikte büyümek çok güzel, {self} iyi ki varsın! ✨',
  'Elleriniz hiç ayrılmasın, benim patim hep arada! 🤝',
  'Hav! Bugün {other}’ye minik bir sürpriz yapma günü olabilir! 🎁',
  'Göbeğim guruldamıyor, sadece ilgi gurultusu bu! 🥺',
  'Dünya küçük ama sizin evreniniz çok kocaman 💫',
  'Bazen sadece yan yana susmak bile çok güzel, değil mi {self}? 🌙',
  '{self} seni öptüm! Yanakta ıslaklık kaldıysa benden! 💋',
  'Kuyruğum metronom gibi: tık-tık, {self} geldi! 🎵',
  'Büyüdükçe daha çok sevgi sığıyor kalbime! 💗',
  '{self} bugün çok güzel/yakışıklı olmuşsun, hav! 😍',
  'Prenses Muamelesi oyununda bana da yer var mı? 👑',
  'Minik bir öpücük = 1000 mutluluk puanı! 😘',
  'Hadi {self}, bugün {other}’yi güldürecek 1 cümle yaz! 💌',
  'Kocaman Tiramisu olma yolunda emin adımlarla ilerliyorum! 🐾',
];

export interface PuppyAdvice {
  id: string;
  category: string;
  emoji: string;
  text: string;
}

export const PUPPY_COUPLE_ADVICE: PuppyAdvice[] = [
  { id: 'adv-1', category: 'Romantik', emoji: '💕', text: 'Bugün {other}’ye telefonuna bakmadan 20 saniye sıkıca sarıl; ikimizin de kalbi dolsun!' },
  { id: 'adv-2', category: 'Mini Randevu', emoji: '☕', text: 'Birlikte gerçek bir tiramisu yiyip kahve için — adını benden aldığını unutmayın! 🍰' },
  { id: 'adv-3', category: 'Tatlı Sürpriz', emoji: '🎁', text: '{other}’ye habersizce "Aklıma geldin, seni çok seviyorum" diyen 15 saniyelik ses kaydı at!' },
  { id: 'adv-4', category: 'Eğlenceli', emoji: '🎲', text: 'Şarkıyı Bil oyununda 5 turluk kapışma yapın; kaybeden kazanana kahve ısmarlasın! ☕' },
  { id: 'adv-5', category: 'Evde Keyif', emoji: '🛋️', text: 'Bu akşam telefonları sessize alıp 20 dakika aynı kulaklıktan sevdiğiniz şarkıları dinleyin!' },
  { id: 'adv-6', category: 'Anı Biriktir', emoji: '📸', text: 'Bugün en saçma ve güldüğünüz pozla bir selfie çekip Fotoğraf Galerisi’ne ekleyin!' },
  { id: 'adv-7', category: 'Romantik', emoji: '💌', text: 'Günlük notuna bugün {other}’de en çok sevdiğin 3 minik detayı yaz!' },
  { id: 'adv-8', category: 'Mini Randevu', emoji: '🌅', text: 'Hava uygunsa el ele 15 dakikalık bir gün batımı veya akşam yürüyüşüne çıkın!' },
  { id: 'adv-9', category: 'Tatlı Sürpriz', emoji: '🍫', text: 'Markete girip 100 TL bütçeyle birbirinize en komik veya en sevilen atıştırmalık sepeti hazırlayın!' },
  { id: 'adv-10', category: 'Eğlenceli', emoji: '👑', text: 'Prenses Muamelesi? oyunundan 5 kart oynayın; en komik itirafı not olarak saklayın!' },
  { id: 'adv-11', category: 'Evde Keyif', emoji: '🍿', text: 'İkinizin de daha önce izlemediği nostaljik bir film seçin, mısır patlatıp ev sineması kurun!' },
  { id: 'adv-12', category: 'Anı Biriktir', emoji: '🎬', text: 'Bu haftanın en güzel anısını 1 dakikalığına konuşup Geçmişten Bir Anı gibi kutlayın!' },
  { id: 'adv-13', category: 'Romantik', emoji: '🌙', text: 'Yatmadan önce "Bugün seninle ilgili en çok şuna sevindim..." cümlesini tamamlayın!' },
  { id: 'adv-14', category: 'Mini Randevu', emoji: '🍳', text: 'Daha önce hiç denemediğiniz kolay bir kahvaltı veya tatlı tarifini birlikte yapın!' },
  { id: 'adv-15', category: 'Tatlı Sürpriz', emoji: '📝', text: '{other}’nin çantasına, defterine ya da telefon ekranına minik bir aşk notu bırak!' },
  { id: 'adv-16', category: 'Eğlenceli', emoji: '💃', text: 'En sevdiğiniz Türkçe pop şarkısını açıp odada 3 dakika boyunca hiç utanmadan dans edin!' },
  { id: 'adv-17', category: 'Evde Keyif', emoji: '🧩', text: 'Çayları koyup telefondan uzak 10 dakikalık "hayal tatili" planı yapın!' },
  { id: 'adv-18', category: 'Anı Biriktir', emoji: '⭐', text: '2027 Hedeflerimize bu akşam 1 tane çılgın, 1 tane minik mutluluk hedefi ekleyin!' },
  { id: 'adv-19', category: 'Romantik', emoji: '✨', text: 'İlk buluştuğunuz ya da 20 Ocak gecesi aklına gelen en tatlı detayı {other}’ye anlat!' },
  { id: 'adv-20', category: 'Mini Randevu', emoji: '🚶', text: 'Daha önce hiç geçmediğiniz bir sokaktan yürüyüp rastgele bir kafede mola verin!' },
  { id: 'adv-21', category: 'Tatlı Sürpriz', emoji: '🌹', text: '{other}’ye sebep yokken küçük bir çiçek, çikolata ya da sevdiği bir içecek al!' },
  { id: 'adv-22', category: 'Eğlenceli', emoji: '🎤', text: 'Birbirinize "Dünya Gezgini"nde 5 soru sorun; en çok bilen bugünün yemeğini seçsin!' },
  { id: 'adv-23', category: 'Evde Keyif', emoji: '🧴', text: 'Bugün ikinizden biri diğerine 5 dakikalık omuz/el masajı yaparak günü rahatlatsın!' },
  { id: 'adv-24', category: 'Anı Biriktir', emoji: '🎵', text: 'Birbirinize bugün "bizi anlatan şarkıyı" gönderip neden seçtiğinizi söyleyin!' },
  { id: 'adv-25', category: 'Romantik', emoji: '🥰', text: 'Aynı anda gözlerinizi kapatıp birbirinizde en güvendiğiniz özelliği söyleyin!' },
  { id: 'adv-26', category: 'Mini Randevu', emoji: '🍦', text: 'Bir akşam sadece tatlı yemek için dışarı çıkın — ikiniz de birbirinin seçtiği tatlıyı denesin!' },
  { id: 'adv-27', category: 'Tatlı Sürpriz', emoji: '💌', text: 'Galerideki en sevdiğin fotoğrafını {other}’ye atıp "Bu anı tekrar yaşayalım" yaz!' },
  { id: 'adv-28', category: 'Eğlenceli', emoji: '🎨', text: 'Bir kâğıda 60 saniyede birbirinizin portresini çizip kahkaha atarak karşılaştırın!' },
  { id: 'adv-29', category: 'Evde Keyif', emoji: '☕', text: 'İkinize de güzel birer sıcak içecek yapıp pencere kenarında sessizce gökyüzüne bakın!' },
  { id: 'adv-30', category: 'Anı Biriktir', emoji: '💌', text: 'Zaman kapsülüne 1 yıl sonra açılacak kısa bir mektup yazmaya ne dersiniz?' },
  { id: 'adv-31', category: 'Romantik', emoji: '🤝', text: 'Dışarıda yürürken ya da evde otururken {other}’nin elini durduk yere öp!' },
  { id: 'adv-32', category: 'Mini Randevu', emoji: '🌆', text: 'Şehrin yüksek bir noktasına çıkıp gece ışıklarını birlikte izleyerek dilek tutun!' },
  { id: 'adv-33', category: 'Tatlı Sürpriz', emoji: '☀️', text: 'Yarın sabah için {other}’ye uyanınca yüzünü güldürecek özel bir günaydın mesajı hazırla!' },
  { id: 'adv-34', category: 'Eğlenceli', emoji: '😂', text: 'O 10/10 ama... oyununda 5 kart oynayıp birbirinizin "kırmızı çizgilerini" gülerek keşfedin!' },
  { id: 'adv-35', category: 'Evde Keyif', emoji: '🎲', text: 'Birlikte Yapılacaklar listesinden rastgele bir aktivite çekip bu hafta sonu uygulayın!' },
  { id: 'adv-36', category: 'Anı Biriktir', emoji: '🐾', text: 'Bugünkü ruh hâlini ve günün küçük detaylarını deftere kaydet; yıllar sonra çok güleceksiniz!' },
  { id: 'adv-37', category: 'Romantik', emoji: '💬', text: 'Birbirinize "Benim için ne kadar özelsin" temalı sadece 1 cümlelik ama çok içten iltifat edin!' },
  { id: 'adv-38', category: 'Mini Randevu', emoji: '📚', text: 'Bir kitapçıya girip birbirinize 1 adet "seni hatırlattı" kitabı veya kartpostal seçin!' },
  { id: 'adv-39', category: 'Tatlı Sürpriz', emoji: '🥐', text: 'Hafta sonu {other} daha uyanmadan sevdiği simit/kruvasan/kahveyle sürpriz yap!' },
  { id: 'adv-40', category: 'Eğlenceli', emoji: '📸', text: 'İlk fotoğrafınızla aynı pozu bugün yeniden verip "önce & sonra" karesi oluşturun!' },
  { id: 'adv-41', category: 'Evde Keyif', emoji: '🎶', text: 'Ortak "Taha & Asude Roadtrip" çalma listesine bugün 3 yeni şarkı ekleyin!' },
  { id: 'adv-42', category: 'Anı Biriktir', emoji: '🗺️', text: 'Haritadan birlikte gitmek istediğiniz 3 yeni şehir seçip ilkini hedeflere yazın!' },
  { id: 'adv-43', category: 'Romantik', emoji: '🤍', text: 'Küçük bir gerginlik olursa bugün ikinizden biri ilk gülümseyip buzları eriten olsun!' },
  { id: 'adv-44', category: 'Eğlenceli', emoji: '🐶', text: 'Beni birlikte 3 kere sevip {name}’yi büyütün, sonra kimin daha çok şımarttığına karar verin!' },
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

export function readCachedCouplePet(coupleId: string): CouplePetRecord | null {
  try {
    const raw = localStorage.getItem(localKey(coupleId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CouplePetRecord;
    return parsed?.couple_id ? parsed : null;
  } catch {
    return null;
  }
}

export function writeCachedCouplePet(pet: CouplePetRecord): void {
  try {
    localStorage.setItem(localKey(pet.couple_id), JSON.stringify(pet));
  } catch {
    // ignore storage quota errors
  }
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
      const record = data as CouplePetRecord;
      writeCachedCouplePet(record);
      return record;
    }
    const fresh = createDefaultPet(coupleId);
    const { data: inserted } = await supabase
      .from('couple_pets')
      .upsert(fresh, { onConflict: 'couple_id' })
      .select('*')
      .maybeSingle();
    const finalRecord = (inserted as CouplePetRecord) || fresh;
    writeCachedCouplePet(finalRecord);
    return finalRecord;
  }

  const cached = readCachedCouplePet(coupleId);
  if (cached) return cached;
  const fresh = createDefaultPet(coupleId);
  writeCachedCouplePet(fresh);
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
  writeCachedCouplePet(next);

  if (mode === 'supabase' && supabase) {
    const { data, error } = await supabase
      .from('couple_pets')
      .upsert(next, { onConflict: 'couple_id' })
      .select('*')
      .single();
    if (!error && data) {
      const saved = data as CouplePetRecord;
      writeCachedCouplePet(saved);
      return saved;
    }
  }

  return next;
}
