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
  'Benimle ilk kez el ele tutuştuğunda içinden ne geçti?',
  'Birlikte geçirdiğimiz sıradan bir günü nasıl mükemmel yapabiliriz?',
  'Beni en çok hangi anımda "iyi ki o" diye düşündün?',
  'Sana göre aşkımızı en iyi anlatan üç kelime nedir?',
  'Benim sesimde ya da gülüşümde en sevdiğin şey ne?',
  'Birlikte yaşlanınca sabahlarımız nasıl geçsin istersin?',
  'Uzak kaldığımızda beni en çok neyinle özlüyorsun?',
  'Bugün bana sarılmak için en sevdiğin bahane ne olurdu?',
  'Birlikte mutlaka fotoğrafını çekmek istediğin an hangisi?',
  'İkimizin arasında en tatlı iç espri hangisi?',
  'Benim sana yaptığım ve hâlâ unutamadığın küçük bir sürpriz var mı?',
  'Yağmurlu bir akşamda evde baş başa kalsak ilk ne yapardık?',
  'Beni tek bir kokuyla ya da tatla anlatacak olsan ne seçerdin?',
  'Birlikte uyanmak istediğin en güzel manzara neresi?',
  'Zor bir günümde bana en iyi gelen şey ne oluyor sence?',
  'Birbirimize verdiğimiz sözlerden hangisi senin için en kıymetli?',
  'İlk buluşmamızdan aklında en net kalan küçük detay nedir?',
  'Birlikte izlediğimiz gün batımlarından en güzeli hangisiydi?',
  'İlişkimizde seni en çok güvende hissettiren şey ne?',
  'Bana bugün hiç duymadığım tatlı bir iltifat etsen ne derdin?',
  'Birlikte bir gün boyunca telefonsuz kalsak nasıl vakit geçiririz?',
  'Benim hangi yönümü zamanla daha çok sevdin?',
  'Birlikte yazacağımız bir kitap olsaydı ilk cümlesi ne olurdu?',
  'Gelecek yıl dönümümüzde kendimizi nerede kutlarken hayal ediyorsun?',
  'Sana göre birbirimizi en iyi tamamladığımız an hangisi?',
  'Birlikte denediğimiz ve hep tekrar etmek istediğin bir şey var mı?',
  'Gözlerime baktığında en çok ne hissediyorsun?',
  'İlişkimizi bir renkle anlatsan hangi renk olurdu ve neden?',
  'En sevdiğin "biz" fotoğrafımız hangisi ve o gün ne olmuştu?',
  'Birlikte yeni bir gelenek başlatacak olsak ne olsun?',
  'Bugün benim için minik bir dilek tutsan ne dilerdin?',
  'Beni en çok hangi şarkıyı söylerken ya da dinlerken hatırlıyorsun?',
  'Birlikte gece yürüyüşü yapsak hangi konudan konuşurduk?',
  'Benim sana öğrettiğim ya da kattığım en güzel şey ne?',
  'Aşkımızın en eğlenceli yanını nasıl tarif edersin?',
  'Beni uyurken izlediğin ya da düşündüğün tatlı bir an var mı?',
  'Birlikte yapacağımız ilk uzun tatilin ilk durağı neresi olsun?',
  'Bugün kalbinden bana karşı geçen en sade cümle ne?',
  'Birlikte kutlamayı en çok heyecanla beklediğin özel gün hangisi?',
  'Sence bizim hikâyemizin en büyülü kısmı ne?',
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

export const QUIZ_QUESTION_SUGGESTIONS = [
  'En sevdiğim kahve/içecek siparişim hangisi?',
  'Birlikte en çok güldüğümüz an hangisiydi?',
  'Tatil için gözüm kapalı ilk tercihim neresi olur?',
  'Stresli olduğumda beni en çok ne rahatlatır?',
  'En sevdiğim mevsim ve hava durumu hangisi?',
  'Sinema gecesinde ilk hangi atıştırmalığı isterim?',
  'Sabahları uyanır uyanmaz ilk ne yaparım?',
  'Beni en çok hangi küçük sürpriz mutlu eder?',
  'Asla hayır diyemeyeceğim tek yemek hangisi?',
  'Hiç sevmediğim ve yiyemediğim yiyecek ne?',
  'Çocukken en çok ne olmak isterdim?',
  'Müzik listemde en çok tekrar çalan tarz hangisi?',
  'Kızdığımda beni 5 saniyede yumuşatan sihirli şey ne?',
  'Kıskandığımı en çok nasıl belli ederim?',
  'Alışverişte en uzun zaman harcadığım bölüm?',
  'Gece uyumadan önce kesinlikle yaptığım alışkanlık?',
  'En çok izlemekten bıkmadığım film veya dizi?',
  'Bende seni en çok etkileyen ilk şey neydi?',
  'Telefonumda en çok vakit geçirdiğim uygulama?',
  'Bir yarışma kazansam ödülü ilk neye harcardım?',
  'Duygusal anlarda ilk tepkim ne olur?',
  'En çok gitmek istediğim hayal ülkesi neresi?',
  'Sıkıldığımda ya da beklerken yaptığım tik/hareket?',
  'İlk buluşmamızda üzerimde ne renk vardı?',
  'Beni en iyi anlatan 3 kelime hangisidir?',
  'Hafta sonu planım iptal olsa ilk ne hissederim?',
  'En sevdiğim tatlı hangisi (çikolatalı mı sütlü mü)?',
  'En büyük küçük korkum/fobim nedir?',
  'İleride sahiplenmek isteyeceğim evcil hayvan?',
  'Kötü bir günün sonunda benden ne beklerim?',
  'En çok kullandığım emoji hangisi?',
  'Gelecekteki evimizde olmazsa olmazım ne olur?',
] as const;
