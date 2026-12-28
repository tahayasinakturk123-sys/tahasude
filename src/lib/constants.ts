import type { GoalCategory, GoalPriority } from '../types';

export const MOODS = [
  { id: 'happy', emoji: '😊', label: 'Mutlu', color: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200' },
  { id: 'love', emoji: '🥰', label: 'Âşık & Romantik', color: 'bg-blush-200 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200' },
  { id: 'peaceful', emoji: '🌿', label: 'Huzurlu', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200' },
  { id: 'excited', emoji: '✨', label: 'Heyecanlı', color: 'bg-lavender-200 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200' },
  { id: 'laughing', emoji: '😂', label: 'Kahkahalı', color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-500/20 dark:text-yellow-200' },
  { id: 'cozy', emoji: '☕', label: 'Sıcak & Dingin', color: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200' },
  { id: 'dreamy', emoji: '🌙', label: 'Hayalperest', color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200' },
  { id: 'tired', emoji: '😴', label: 'Yorgun ama İyi', color: 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200' },
  { id: 'quiet', emoji: '🌫️', label: 'Durgun', color: 'bg-stone-200/80 text-stone-700 dark:bg-stone-500/25 dark:text-stone-200' },
  { id: 'missing', emoji: '💭', label: 'Özlem Dolu', color: 'bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-200' },
  { id: 'stressed', emoji: '😵‍💫', label: 'Stresli', color: 'bg-orange-100 text-orange-900 dark:bg-orange-500/20 dark:text-orange-200' },
  { id: 'hurt', emoji: '🥺', label: 'Kırgın', color: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200' },
  { id: 'argued', emoji: '⚡', label: 'Kavgalı', color: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200' },
  { id: 'made_up', emoji: '🤍', label: 'Barıştık', color: 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-200' },
] as const;

export const QUICK_EMOJIS = ['💖', '🌸', '✨', '🌙', '☕', '🌊', '🍓', '🎬', '🎵', '📸', '🧸', '✈️', '🌅', '🍰', '💐', '🥂'];

export interface ActivityRatingMeta {
  score: number;
  emoji: string;
  label: string;
}

export const ACTIVITY_RATINGS: readonly ActivityRatingMeta[] = [
  { score: 1, emoji: '🌧️', label: 'Zor bir gündü' },
  { score: 2, emoji: '😕', label: 'Pek sarmadı' },
  { score: 3, emoji: '😐', label: 'İdare eder' },
  { score: 4, emoji: '🙂', label: 'Fena değildi' },
  { score: 5, emoji: '😊', label: 'Güzeldi' },
  { score: 6, emoji: '😄', label: 'Keyifliydi' },
  { score: 7, emoji: '🥰', label: 'Çok tatlıydı' },
  { score: 8, emoji: '🤩', label: 'Harikaydı' },
  { score: 9, emoji: '💖', label: 'Unutulmazdı' },
  { score: 10, emoji: '🌟', label: 'Efsane!' },
] as const;

export function getActivityRatingMeta(rating: number | null | undefined): ActivityRatingMeta | null {
  if (typeof rating !== 'number' || !Number.isFinite(rating)) return null;
  const clamped = Math.min(10, Math.max(1, Math.round(rating)));
  return ACTIVITY_RATINGS.find((r) => r.score === clamped) || null;
}

export const GOAL_CATEGORIES: Array<{ id: GoalCategory; label: string; emoji: string }> = [
  { id: 'travel', label: 'Gezilecek yerler', emoji: '✈️' },
  { id: 'activity', label: 'Birlikte yapılacak aktiviteler', emoji: '🎨' },
  { id: 'food', label: 'Denenecek yemekler', emoji: '🍝' },
  { id: 'learning', label: 'Öğrenilecek şeyler', emoji: '📚' },
  { id: 'special', label: 'Özel günler', emoji: '🎉' },
  { id: 'happiness', label: 'Küçük mutluluklar', emoji: '🌸' },
  { id: 'other', label: 'Diğer', emoji: '✨' },
];

export const PRIORITY_LABELS: Record<GoalPriority, { label: string; badge: string }> = {
  low: { label: 'Düşük', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200' },
  medium: { label: 'Orta', badge: 'bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200' },
  high: { label: 'Yüksek', badge: 'bg-blush-200 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200' },
};

export const GOAL_IDEAS: Array<{ title: string; category: GoalCategory; description: string }> = [
  { title: "Birlikte Kapadokya'ya gitmek", category: 'travel', description: 'Balonların yükseldiği sabahı birlikte izlemek.' },
  { title: 'Gün doğumunu beraber izlemek', category: 'happiness', description: 'Termosa kahve alıp erkenden sahile ya da tepeye çıkmak.' },
  { title: 'Birlikte yeni bir şehir keşfetmek', category: 'travel', description: 'Plansız yürüyüp en tatlı sokakları bulmak.' },
  { title: 'Birlikte ev yapımı yemek yapmak', category: 'food', description: 'İkimizin de hiç denemediği bir tarifi mutfakta yapmak.' },
  { title: 'Basılı bir fotoğraf albümü oluşturmak', category: 'special', description: 'Yılın en sevdiğimiz karelerini bastırıp notlarla süslemek.' },
];

export const SPONTANEOUS_IDEAS = [
  { title: 'Birlikte kahve içmek', category: 'Kahve & Sohbet' },
  { title: 'Sinemaya gitmek', category: 'Eğlence' },
  { title: 'Yeni bir restoran denemek', category: 'Lezzet' },
  { title: 'Sahilde yürümek', category: 'Açık Hava' },
  { title: 'Birlikte oyun oynamak', category: 'Ev Keyfi' },
  { title: 'Gün batımını izlemek', category: 'Romantik' },
  { title: 'Birlikte tatlı yapmak', category: 'Lezzet' },
  { title: 'Piknik sepeti hazırlamak', category: 'Açık Hava' },
];

export const ROMANTIC_SAVE_MESSAGES = [
  'Bugün de birlikte güzel bir anı biriktirdiniz.',
  'Bir gün bunlara dönüp bakınca çok güleceksiniz.',
  'Bu anı artık sonsuza kadar sizin.',
  'Küçük anılar, en büyük hikâyeyi oluşturur.',
  'İkinizin evrenine yeni bir yıldız daha eklendi.',
];

export const SPECIAL_QUESTIONS_POOL = [
  'Birlikte yaşadığımız en komik an hangisiydi?',
  'İlk tanıştığımızda benim hakkımda ne düşünmüştün?',
  'Birlikte tekrar yaşamak istediğin gün hangisi?',
  'Birlikte gitmek istediğin ülke neresi?',
  'Bende en sevdiğin küçük alışkanlık ne?',
  'Bizi anlatan bir film olsaydı adı ne olurdu?',
  'Hangi şarkıyı duyduğunda aklına hemen ben geliyorum?',
  'Birlikte geçirdiğimiz en huzurlu akşam hangisiydi?',
  '5 yıl sonra bugün ne yapıyor olmamızı hayal ediyorsun?',
  'Sence ikimizin en iyi yaptığı şey ne?',
  'Birlikte öğreneceğimiz ilk yeni beceri ne olsun?',
  'Hiç plan yapmadan bu hafta sonu nereye kaçardık?',
  'Birlikte yemek yaparken en çok güldüğümüz an hangisiydi?',
  'Bugün beni tek bir kelimeyle tarif etsen hangisi olurdu?',
  'Birlikte izlediğimiz en unutulmaz film veya dizi hangisiydi?',
  'Gelecekteki evimizde mutlaka olmasını istediğin detay nedir?',
  'Sana kendimi en çok sevdiğimi hissettiren küçük davranışım ne?',
  'Bir günlüğüne istediğimiz bir şehre ışınlansak neresi olurdu?',
  'Hangi mevsim bizi en çok yansıtıyor ve neden?',
  'Yıllar sonra bu uygulamayı açtığımızda ilk hangi yıla bakarsın?',
];

export const COUNTDOWN_CATEGORIES = [
  { id: 'anniversary', label: 'Yıl Dönümü', emoji: '💖' },
  { id: 'birthday', label: 'Doğum Günü', emoji: '🎂' },
  { id: 'travel', label: 'Seyahat', emoji: '✈️' },
  { id: 'special', label: 'Özel Etkinlik', emoji: '✨' },
] as const;

export const YEAR_SUGGESTION_TITLES: Record<number, string> = {
  2027: 'Birlikte Biriktirdiğimiz İlk Yıl',
  2028: 'Yeni Bir Sayfa',
  2029: 'Birlikte Daha Fazla Anı',
  2030: 'Hikâyemiz Devam Ediyor',
};

export const NUDGE_OPTIONS = [
  { kind: 'thinking', emoji: '💕', label: 'Seni düşündüm', pastText: 'seni düşündü' },
  { kind: 'miss', emoji: '💭', label: 'Seni özledim', pastText: 'seni özledi' },
  { kind: 'kiss', emoji: '😘', label: 'Öpücük', pastText: 'sana öpücük gönderdi' },
  { kind: 'hug', emoji: '🤍', label: 'Sarılma', pastText: 'sana sıkıca sarıldı' },
] as const;
