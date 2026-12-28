export type QuestionCategory = 'all' | 'romantic' | 'fun' | 'deep' | 'future';
export type DilemmaCategory = 'all' | 'romantic' | 'tricky' | 'relationship' | 'adventure';

export interface DailyQuestionItem {
  text: string;
  category: Exclude<QuestionCategory, 'all'>;
}

export interface DilemmaItem {
  id: string;
  category: Exclude<DilemmaCategory, 'all'>;
  optionA: string;
  optionB: string;
}

export const QUESTION_CATEGORIES: Array<{ id: QuestionCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'romantic', label: 'Romantik 💕' },
  { id: 'fun', label: 'Eğlenceli 😂' },
  { id: 'deep', label: 'Derin & İtiraf 🌙' },
  { id: 'future', label: 'Gelecek & Hayal ✨' },
];

export const DILEMMA_CATEGORIES: Array<{ id: DilemmaCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'romantic', label: 'Romantik 💕' },
  { id: 'tricky', label: 'Zor & Çelişkili 😈' },
  { id: 'relationship', label: 'İlişki ⚖️' },
  { id: 'adventure', label: 'Hayal & Macera ✨' },
];

/** 130 diverse Turkish couple questions across 4 categories (first 60 match legacy indexes) */
export const RICH_DAILY_QUESTIONS: DailyQuestionItem[] = [
  // --- Original 60 categorized cleanly ---
  { text: 'Birlikte yaşadığımız en komik an hangisiydi?', category: 'fun' },
  { text: 'İlk tanıştığımızda benim hakkımda ne düşünmüştün?', category: 'deep' },
  { text: 'Birlikte tekrar yaşamak istediğin gün hangisi?', category: 'romantic' },
  { text: 'Birlikte gitmek istediğin ülke neresi?', category: 'future' },
  { text: 'Bende en sevdiğin küçük alışkanlık ne?', category: 'romantic' },
  { text: 'Bizi anlatan bir film olsaydı adı ne olurdu?', category: 'fun' },
  { text: 'Hangi şarkıyı duyduğunda aklına hemen ben geliyorum?', category: 'romantic' },
  { text: 'Birlikte geçirdiğimiz en huzurlu akşam hangisiydi?', category: 'romantic' },
  { text: '5 yıl sonra bugün ne yapıyor olmamızı hayal ediyorsun?', category: 'future' },
  { text: 'Sence ikimizin en iyi yaptığı şey ne?', category: 'fun' },
  { text: 'Birlikte öğreneceğimiz ilk yeni beceri ne olsun?', category: 'future' },
  { text: 'Hiç plan yapmadan bu hafta sonu nereye kaçardık?', category: 'future' },
  { text: 'Birlikte yemek yaparken en çok güldüğümüz an hangisiydi?', category: 'fun' },
  { text: 'Bugün beni tek bir kelimeyle tarif etsen hangisi olurdu?', category: 'romantic' },
  { text: 'Birlikte izlediğimiz en unutulmaz film veya dizi hangisiydi?', category: 'fun' },
  { text: 'Gelecekteki evimizde mutlaka olmasını istediğin detay nedir?', category: 'future' },
  { text: 'Sana kendimi en çok sevdiğimi hissettiren küçük davranışım ne?', category: 'deep' },
  { text: 'Bir günlüğüne istediğimiz bir şehre ışınlansak neresi olurdu?', category: 'future' },
  { text: 'Hangi mevsim bizi en çok yansıtıyor ve neden?', category: 'romantic' },
  { text: 'Yıllar sonra bu uygulamayı açtığımızda ilk hangi yıla bakarsın?', category: 'future' },
  { text: 'Benimle ilk kez el ele tutuştuğunda içinden ne geçti?', category: 'romantic' },
  { text: 'Birlikte geçirdiğimiz sıradan bir günü nasıl mükemmel yapabiliriz?', category: 'romantic' },
  { text: 'Beni en çok hangi anımda "iyi ki o" diye düşündün?', category: 'deep' },
  { text: 'Sana göre aşkımızı en iyi anlatan üç kelime nedir?', category: 'romantic' },
  { text: 'Benim sesimde ya da gülüşümde en sevdiğin şey ne?', category: 'romantic' },
  { text: 'Birlikte yaşlanınca sabahlarımız nasıl geçsin istersin?', category: 'future' },
  { text: 'Uzak kaldığımızda beni en çok neyinle özlüyorsun?', category: 'romantic' },
  { text: 'Bugün bana sarılmak için en sevdiğin bahane ne olurdu?', category: 'fun' },
  { text: 'Birlikte mutlaka fotoğrafını çekmek istediğin an hangisi?', category: 'future' },
  { text: 'İkimizin arasında en tatlı iç espri hangisi?', category: 'fun' },
  { text: 'Benim sana yaptığım ve hâlâ unutamadığın küçük bir sürpriz var mı?', category: 'romantic' },
  { text: 'Yağmurlu bir akşamda evde baş başa kalsak ilk ne yapardık?', category: 'romantic' },
  { text: 'Beni tek bir kokuyla ya da tatla anlatacak olsan ne seçerdin?', category: 'fun' },
  { text: 'Birlikte uyanmak istediğin en güzel manzara neresi?', category: 'future' },
  { text: 'Zor bir günümde bana en iyi gelen şey ne oluyor sence?', category: 'deep' },
  { text: 'Birbirimize verdiğimiz sözlerden hangisi senin için en kıymetli?', category: 'deep' },
  { text: 'İlk buluşmamızdan aklında en net kalan küçük detay nedir?', category: 'romantic' },
  { text: 'Birlikte izlediğimiz gün batımlarından en güzeli hangisiydi?', category: 'romantic' },
  { text: 'İlişkimizde seni en çok güvende hissettiren şey ne?', category: 'deep' },
  { text: 'Bana bugün hiç duymadığım tatlı bir iltifat etsen ne derdin?', category: 'romantic' },
  { text: 'Birlikte bir gün boyunca telefonsuz kalsak nasıl vakit geçiririz?', category: 'fun' },
  { text: 'Benim hangi yönümü zamanla daha çok sevdin?', category: 'deep' },
  { text: 'Birlikte yazacağımız bir kitap olsaydı ilk cümlesi ne olurdu?', category: 'romantic' },
  { text: 'Gelecek yıl dönümümüzde kendimizi nerede kutlarken hayal ediyorsun?', category: 'future' },
  { text: 'Sana göre birbirimizi en iyi tamamladığımız an hangisi?', category: 'deep' },
  { text: 'Birlikte denediğimiz ve hep tekrar etmek istediğin bir şey var mı?', category: 'fun' },
  { text: 'Gözlerime baktığında en çok ne hissediyorsun?', category: 'romantic' },
  { text: 'İlişkimizi bir renkle anlatsan hangi renk olurdu ve neden?', category: 'fun' },
  { text: 'En sevdiğin "biz" fotoğrafımız hangisi ve o gün ne olmuştu?', category: 'romantic' },
  { text: 'Birlikte yeni bir gelenek başlatacak olsak ne olsun?', category: 'future' },
  { text: 'Bugün benim için minik bir dilek tutsan ne dilerdin?', category: 'romantic' },
  { text: 'Beni en çok hangi şarkıyı söylerken ya da dinlerken hatırlıyorsun?', category: 'romantic' },
  { text: 'Birlikte gece yürüyüşü yapsak hangi konudan konuşurduk?', category: 'deep' },
  { text: 'Benim sana öğrettiğim ya da kattığım en güzel şey ne?', category: 'deep' },
  { text: 'Aşkımızın en eğlenceli yanını nasıl tarif edersin?', category: 'fun' },
  { text: 'Beni uyurken izlediğin ya da düşündüğün tatlı bir an var mı?', category: 'romantic' },
  { text: 'Birlikte yapacağımız ilk uzun tatilin ilk durağı neresi olsun?', category: 'future' },
  { text: 'Bugün kalbinden bana karşı geçen en sade cümle ne?', category: 'deep' },
  { text: 'Birlikte kutlamayı en çok heyecanla beklediğin özel gün hangisi?', category: 'future' },
  { text: 'Sence bizim hikâyemizin en büyülü kısmı ne?', category: 'deep' },

  // --- 70 brand-new diverse questions ---
  // Fun / Playful (20)
  { text: 'İkimiz bir yarışmaya katılsak kesin birinci olacağımız konu ne olurdu?', category: 'fun' },
  { text: 'Benim en çok tekrarladığım kelime ya da cümle hangisi?', category: 'fun' },
  { text: 'Bir günlüğüne bedenlerimizi değiştirsek ilk ne yapardın?', category: 'fun' },
  { text: 'İkimizden hangimiz daha çok trip atıyor, dürüstçe söyle!', category: 'fun' },
  { text: 'Beni bir hayvanla eşleştirsen hangisi olurdum ve neden?', category: 'fun' },
  { text: 'Birlikte açacağımız küçük bir kafe olsaydı adı ne olurdu?', category: 'fun' },
  { text: 'Telefonda beni hangi komik lakapla kaydederdin?', category: 'fun' },
  { text: 'İlk görüşte bana dair tamamen yanlış sandığın bir şey var mıydı?', category: 'fun' },
  { text: 'Acıktığımda nasıl bir insana dönüşüyorum, tek cümleyle tarif et!', category: 'fun' },
  { text: 'Birlikte bir dizide rol alsak karakterlerimiz nasıl olurdu?', category: 'fun' },
  { text: 'Benim gizlice yaptığımı düşündüğün en komik alışkanlık ne?', category: 'fun' },
  { text: 'Zombi istilası çıksa aramızdan kim daha uzun hayatta kalırdı?', category: 'fun' },
  { text: 'Alışverişe çıktığımızda ikimizin en klasik diyaloğu ne oluyor?', category: 'fun' },
  { text: 'Beni bir yemekle tarif etsen hangisi olurdum?', category: 'fun' },
  { text: 'En son ne zaman benim yüzümden kahkaha atmaktan ağladın?', category: 'fun' },
  { text: 'Uyku hâlimi 1’den 10’a kadar puanlasan kaç verirdin?', category: 'fun' },
  { text: 'Birlikte karaoke yapsak kesin söyleyeceğimiz şarkı hangisi?', category: 'fun' },
  { text: 'Benim hangi mimik veya bakışım seni anında güldürüyor?', category: 'fun' },
  { text: 'Çektiğim fotoğraflarda en sevdiğin ve en komik detay ne?', category: 'fun' },
  { text: 'Mesajlarda en çok kullandığım emoji hangisi sence?', category: 'fun' },

  // Romantic (18)
  { text: 'Beni ilk özlediğini fark ettiğin an ne yapıyordun?', category: 'romantic' },
  { text: 'Sana göre en romantik küçük jestim hangisi oldu?', category: 'romantic' },
  { text: 'Aynı anda hiç konuşmadan saatlerce dursak bile neden sıkılmayız?', category: 'romantic' },
  { text: 'Benim hangi kıyafetimi üzerimde en çok beğeniyorsun?', category: 'romantic' },
  { text: 'En sevdiğin sarılma türümüz hangisi?', category: 'romantic' },
  { text: 'Beni sevmenin sende yarattığı en güzel değişim ne?', category: 'romantic' },
  { text: 'Kalabalıkta göz göze geldiğimizde aklından ilk ne geçiyor?', category: 'romantic' },
  { text: 'Birlikte yediğimiz en unutulmaz akşam yemeği hangisiydi?', category: 'romantic' },
  { text: 'Bana hiç söylemediğin ama beni görünce hissettiğin tatlı bir şey var mı?', category: 'romantic' },
  { text: 'Ellerim hakkında aklında kalan en güzel his ne?', category: 'romantic' },
  { text: 'İçinde "biz" geçen en sevdiğin anı fotoğrafı zihninde hangisi?', category: 'romantic' },
  { text: 'Bana bir aşk mektubu yazsan başlığı ne olurdu?', category: 'romantic' },
  { text: 'Birlikte gün doğumunda hangi şehrin çatısında oturmak isterdin?', category: 'romantic' },
  { text: 'Benim seni öpme şeklimde ya da yanağına dokunuşumda neyi seviyorsun?', category: 'romantic' },
  { text: 'Birlikte ıslandığımız ya da üşüdüğümüz ama çok mutlu olduğumuz bir an?', category: 'romantic' },
  { text: 'Sabah ilk "günaydın" mesajım sana ne hissettiriyor?', category: 'romantic' },
  { text: 'Beni hayal ederken aklına gelen ilk sahne hangisi?', category: 'romantic' },
  { text: 'Sana göre bu haftanın en güzel "biz" anı neydi?', category: 'romantic' },

  // Deep & Confession (17)
  { text: 'İlişkimizde "bunu daha sık yapsak harika olur" dediğin bir şey var mı?', category: 'deep' },
  { text: 'Benden özür dilemek yerine gurur yapıp sustuğun bir an oldu mu?', category: 'deep' },
  { text: 'Tartıştığımızda benden ilk olarak duymak istediğin şey ne oluyor?', category: 'deep' },
  { text: 'Sana gerçekten sevildiğini en net kanıtlayan ânımız hangisiydi?', category: 'deep' },
  { text: 'Bana karşı en çok korktuğun şey ne?', category: 'deep' },
  { text: 'Son zamanlarda içinde tutup bana söyleyemediğin küçük bir kırgınlık var mı?', category: 'deep' },
  { text: 'Birbirimizi daha iyi anlamak için sence neye daha çok dikkat etmeliyiz?', category: 'deep' },
  { text: 'Beni en çok hangi konuda kıskandığını itiraf edebilir misin?', category: 'deep' },
  { text: 'Zorlandığımda benimle nasıl konuşmanı isterdim?', category: 'deep' },
  { text: 'İlişkimizde en çok büyüdüğümüzü hissettiğin olay hangisiydi?', category: 'deep' },
  { text: 'Sana göre ilişkide güveni en çok ne besliyor?', category: 'deep' },
  { text: 'Bana söylemekten çekindiğin ama bilmemi istediğin bir hayalin var mı?', category: 'deep' },
  { text: 'Geçmişteki bir kavgamızda bugün olsa neyi farklı yapardın?', category: 'deep' },
  { text: 'Hangi davranışım seni farkında olmadan üzebiliyor?', category: 'deep' },
  { text: 'Birbirimize en çok hangi konuda teşekkür etmeliyiz?', category: 'deep' },
  { text: 'Senin için gerçek bir "ev" hissi ne demek, ben bunun neresindeyim?', category: 'deep' },
  { text: 'Beni tanıdıktan sonra aşka bakışın nasıl değişti?', category: 'deep' },

  // Future & Dreams (15)
  { text: 'Birlikte sahiplenmek isteyeceğimiz bir evcil hayvan olsa ne olurdu?', category: 'future' },
  { text: 'İkimizin de hiç görmediği hangi 3 ülkeye sırayla gitmeliyiz?', category: 'future' },
  { text: 'Emekli olduğumuzda nerede ve nasıl bir evde yaşamak istersin?', category: 'future' },
  { text: '10. yıl dönümümüzü nasıl bir sürprizle kutlayalım?', category: 'future' },
  { text: 'Birlikte karavanla Türkiye turu yapsak ilk durak neresi olur?', category: 'future' },
  { text: 'Gelecekte mutlaka birlikte denemek istediğin adrenalin dolu aktivite ne?', category: 'future' },
  { text: 'Yeni yılda ikimiz için tek bir büyük hedef seçsen ne olurdu?', category: 'future' },
  { text: 'Kışın kar altında şömineli bir kulübe mi, yazın sessiz bir koy mu?', category: 'future' },
  { text: 'Birlikte alacağımız ilk ortak eşya ne olsun isterdin?', category: 'future' },
  { text: 'Gelecekte birbirimize her ay yapacağımız bir ritüel ne olsun?', category: 'future' },
  { text: 'Birlikte yeni bir dil öğrensek hangisi olurdu?', category: 'future' },
  { text: 'İlk büyük kutlamamızda sofrada mutlaka ne olmalı?', category: 'future' },
  { text: 'Yıllar sonra torunlarımıza ya da dostlarımıza anlatacağımız hikâyemiz ne?', category: 'future' },
  { text: 'Bir gün şehir dışına tamamen taşınma şansımız olsa nereye giderdik?', category: 'future' },
  { text: 'Önümüzdeki 1 ay içinde birlikte gerçekleştireceğimiz en güzel plan ne olsun?', category: 'future' },
];

/** 60 fun & thought-provoking conflicting couple dilemmas (15 per category) */
export const CONFLICTING_DILEMMAS: DilemmaItem[] = [
  // --- Romantic (15) ---
  { id: 'r1', category: 'romantic', optionA: 'Sürpriz bir mektup ve el yazısı not', optionB: 'Büyük ve planlı bir akşam yemeği sürprizi' },
  { id: 'r2', category: 'romantic', optionA: 'Yağmurda aynı şemsiyenin altında yürümek', optionB: 'Evde battaniye altında film maratonu' },
  { id: 'r3', category: 'romantic', optionA: 'Her sabah tatlı bir günaydın mesajı', optionB: 'Her gece yatmadan 5 dakikalık sesli görüşme' },
  { id: 'r4', category: 'romantic', optionA: 'Güneşin doğuşunu birlikte izlemek', optionB: 'Gece yıldızların altında sohbet etmek' },
  { id: 'r5', category: 'romantic', optionA: 'Plansız spontane bir buluşma', optionB: 'Günler öncesinden özenle planlanmış randevu' },
  { id: 'r6', category: 'romantic', optionA: 'Haftada bir çiçek veya minik bir hediye', optionB: 'Yılda bir unutulmaz büyük tatil' },
  { id: 'r7', category: 'romantic', optionA: 'El ele sokaklarda kaybolmak', optionB: 'Sahilde sessizce oturup dalga dinlemek' },
  { id: 'r8', category: 'romantic', optionA: 'Birlikte yemek yapıp mutfağı dağıtmak', optionB: 'Şık bir restoranda baş başa yemek yemek' },
  { id: 'r9', category: 'romantic', optionA: 'Birbirimize eski fotoğraflarımızdan albüm yapmak', optionB: 'Aynı günün videosunu çekip film yapmak' },
  { id: 'r10', category: 'romantic', optionA: 'Kalabalıkta herkesin içinde elimi tutman', optionB: 'Baş başayken uzun uzun sarılman' },
  { id: 'r11', category: 'romantic', optionA: 'En sevdiğim şarkıyı bana armağan etmen', optionB: 'Benim için kısa bir şiir/not yazman' },
  { id: 'r12', category: 'romantic', optionA: 'Kış akşamı sıcak çikolata ve şömine', optionB: 'Yaz akşamı dondurma ve açık hava sineması' },
  { id: 'r13', category: 'romantic', optionA: 'Uzak bir yerden kartpostal göndermek', optionB: 'Geri döndüğümde kocaman bir sürpriz kutu' },
  { id: 'r14', category: 'romantic', optionA: 'Birbirimizin en sevdiği kıyafeti giymek', optionB: 'Çift olarak uyumlu kombin yapmak' },
  { id: 'r15', category: 'romantic', optionA: 'Her ay dönümünde küçük bir pasta', optionB: 'Her ay dönümünde yeni bir mekân keşfi' },

  // --- Tricky / Conflicting (15) ---
  { id: 't1', category: 'tricky', optionA: 'Birbirimizin tüm mesajlarını 1 gün görmek', optionB: 'Birbirimizin aklından geçenleri 10 dk duymak' },
  { id: 't2', category: 'tricky', optionA: 'Kavga sonrası hemen konuşup çözmek', optionB: 'Önce biraz sakinleşip sonra konuşmak' },
  { id: 't3', category: 'tricky', optionA: 'İlk buluşmamızı sıfırdan tekrar yaşamak', optionB: '5 yıl sonraki hâlimizi 1 saatliğine görmek' },
  { id: 't4', category: 'tricky', optionA: 'Partnerinin hep geç kalması ama çok tatlı olması', optionB: 'Dakik olması ama bazen aceleci/gergin olması' },
  { id: 't5', category: 'tricky', optionA: 'Sevgilinin tüm şifrelerini bilmek', optionB: 'Hiç bilmemek ama %100 güvenmek' },
  { id: 't6', category: 'tricky', optionA: 'Çok romantik ama bazen unutkan bir sevgili', optionB: 'Hiçbir tarihi unutmayan ama daha düz bir sevgili' },
  { id: 't7', category: 'tricky', optionA: 'Partnerinin acı gerçeği anında söylemesi', optionB: 'Seni üzmemek için biraz yumuşatıp söylemesi' },
  { id: 't8', category: 'tricky', optionA: '1 yıl boyunca hiç fotoğraf çekilmemek', optionB: '1 yıl boyunca telefonun sadece birbirimizle çalışması' },
  { id: 't9', category: 'tricky', optionA: 'Her zaman haklı çıkmak', optionB: 'Her zaman hızlıca barışan taraf olmak' },
  { id: 't10', category: 'tricky', optionA: 'Çok komik ama bazen patavatsız espriler', optionB: 'Çok sakin ama hiç güldürmeyen ciddi sohbetler' },
  { id: 't11', category: 'tricky', optionA: 'Tatil boyunca hep yağmur yağsın ama birlikteyiz', optionB: 'Harika güneş olsun ama 2 gün ayrı kalalım' },
  { id: 't12', category: 'tricky', optionA: 'Bütün eski anıları unutup yeniden âşık olmak', optionB: 'Tüm anıları koruyup daha sakin devam etmek' },
  { id: 't13', category: 'tricky', optionA: 'Birlikte hep aynı sevdiğimiz kafeye gitmek', optionB: 'Her seferinde risk alıp yeni yer denemek' },
  { id: 't14', category: 'tricky', optionA: 'Sabah insanı sevgili (07:00 kahve hazır)', optionB: 'Gece kuşu sevgili (02:00 derin sohbet)' },
  { id: 't15', category: 'tricky', optionA: 'İlk adımı hep senin atman', optionB: 'İlk adımı hep karşı tarafın atması' },

  // --- Relationship (15) ---
  { id: 'l1', category: 'relationship', optionA: 'İlişkide daha fazla fiziksel temas (sarılma)', optionB: 'Daha fazla güzel söz ve takdir cümlesi' },
  { id: 'l2', category: 'relationship', optionA: 'Hafta sonunu sadece ikimiz baş başa geçirmek', optionB: 'Arkadaş grubumuzla eğlenceli bir akşam' },
  { id: 'l3', category: 'relationship', optionA: 'İki tarafın da her şeye aynı anda karar vermesi', optionB: 'Her konuda sırayla birimizin karar vermesi' },
  { id: 'l4', category: 'relationship', optionA: 'Küçük meseleleri görmezden gelip geçmek', optionB: 'Her küçük detayı konuşup netleştirmek' },
  { id: 'l5', category: 'relationship', optionA: 'Birlikte bol bol fotoğraf & video biriktirmek', optionB: 'Telefonu kaldırıp sadece ânı yaşamak' },
  { id: 'l6', category: 'relationship', optionA: 'Özel günlerde hep yalnız kutlamak', optionB: 'Aile ve dostlarla büyük kutlama yapmak' },
  { id: 'l7', category: 'relationship', optionA: 'Bütçeyi birlikte sıkı planlamak', optionB: 'Biraz daha rahat harcayıp anı biriktirmek' },
  { id: 'l8', category: 'relationship', optionA: 'Ev işlerinde herkesin sabit görevi olsun', optionB: 'O gün kim müsaitse o yapsın' },
  { id: 'l9', category: 'relationship', optionA: 'Birbirimize gün içinde sürekli yazışmak', optionB: 'Akşam buluşunca/konuşunca her şeyi anlatmak' },
  { id: 'l10', category: 'relationship', optionA: 'Sorun olunca dışarı çıkıp yürüyerek konuşmak', optionB: 'Evde oturup sakince göz göze konuşmak' },
  { id: 'l11', category: 'relationship', optionA: 'Sosyal medyada bol bol birlikte paylaşım', optionB: 'İlişkiyi sadece kendimize özel saklamak' },
  { id: 'l12', category: 'relationship', optionA: 'Zor günde uzun uzun dinlenmek', optionB: 'Kafa dağıtılsın diye güldürülüp dışarı çıkarılmak' },
  { id: 'l13', category: 'relationship', optionA: 'Aynı hobileri birlikte yapmak', optionB: 'Farklı hobiler edinip akşam birbirimize anlatmak' },
  { id: 'l14', category: 'relationship', optionA: 'Doğum gününde sürpriz parti', optionB: 'Doğum gününde baş başa şehir dışı kaçamak' },
  { id: 'l15', category: 'relationship', optionA: 'Aşk mı daha önemli?', optionB: 'Dostluk ve anlayış mı daha önemli?' },

  // --- Adventure / Future (15) ---
  { id: 'a1', category: 'adventure', optionA: 'Kapadokya’da balonla gün doğumu', optionB: 'İtalya sokaklarında Vespa & dondurma' },
  { id: 'a2', category: 'adventure', optionA: 'Deniz kenarında küçük bir yazlık ev', optionB: 'Orman içinde şömineli ahşap ev' },
  { id: 'a3', category: 'adventure', optionA: 'Karavanla 1 aylık Avrupa turu', optionB: 'Maldivler’de 1 haftalık lüks tatil' },
  { id: 'a4', category: 'adventure', optionA: 'Kuzey ışıklarını birlikte izlemek', optionB: 'Paris’te gece ışıkları altında dans etmek' },
  { id: 'a5', category: 'adventure', optionA: 'Büyük ve hareketli bir şehirde yaşamak', optionB: 'Sakin, küçük bir sahil kasabasında yaşamak' },
  { id: 'a6', category: 'adventure', optionA: 'Tatilde her müzeyi ve sokağı gezmek', optionB: 'Tüm gün deniz/havuz kenarında dinlenmek' },
  { id: 'a7', category: 'adventure', optionA: 'Birlikte kedi sahiplenmek', optionB: 'Birlikte köpek sahiplenmek' },
  { id: 'a8', category: 'adventure', optionA: 'Çadır kurup doğada kamp yapmak', optionB: 'Konforlu butik otelde uyanmak' },
  { id: 'a9', category: 'adventure', optionA: 'Birlikte konser ve festival gezmek', optionB: 'Tiyatro, sergi ve sakin kültür geceleri' },
  { id: 'a10', category: 'adventure', optionA: 'Gelecekte 100 yıllık eski tarihi bir ev yenilemek', optionB: 'Sıfır, modern ve akıllı bir ev kurmak' },
  { id: 'a11', category: 'adventure', optionA: 'Uzakdoğu sokak yemeklerini denemek', optionB: 'Fransa ve İtalya mutfağı turu' },
  { id: 'a12', category: 'adventure', optionA: 'Yamaç paraşütü gibi adrenalin denemek', optionB: 'Tekne turuyla sakin koyları keşfetmek' },
  { id: 'a13', category: 'adventure', optionA: 'Kış tatilinde kayak ve sıcak salep', optionB: 'Yaz tatilinde dalış ve gün batımı' },
  { id: 'a14', category: 'adventure', optionA: 'İkimizin de bildiği bir şehirde yeni anılar', optionB: 'İkimizin de ilk kez gittiği gizemli bir ülke' },
  { id: 'a15', category: 'adventure', optionA: 'Kendi bahçemizde sebze & çiçek yetiştirmek', optionB: 'Bol balkonlu yüksek manzaralı bir teras' },
];

// ============================================================================
// "HANGİMİZ DAHA ÇOK?" (55 blind-vote couple cards)
// ============================================================================
export interface MostLikelyItem {
  id: string;
  text: string;
}

export const MOST_LIKELY_QUESTIONS: MostLikelyItem[] = [
  { id: 'ml1', text: 'Hangimiz daha çok trip atar?' },
  { id: 'ml2', text: 'Hangimiz kavgadan sonra ilk mesajı atar?' },
  { id: 'ml3', text: 'Hangimiz daha kıskanç?' },
  { id: 'ml4', text: 'Hangimiz daha çok "seni seviyorum" der?' },
  { id: 'ml5', text: 'Hangimiz buluşmaya daha çok geç kalır?' },
  { id: 'ml6', text: 'Hangimiz daha çok fotoğraf çeker?' },
  { id: 'ml7', text: 'Hangimiz film izlerken ilk uyuyakalır?' },
  { id: 'ml8', text: 'Hangimiz daha romantik sürprizler yapar?' },
  { id: 'ml9', text: 'Hangimiz acıkınca daha huysuz olur?' },
  { id: 'ml10', text: 'Hangimiz daha unutkan?' },
  { id: 'ml11', text: 'Hangimiz daha çok tatlı ister?' },
  { id: 'ml12', text: 'Hangimiz mesajlara daha hızlı döner?' },
  { id: 'ml13', text: 'Hangimiz daha inatçı?' },
  { id: 'ml14', text: 'Hangimiz daha çok güler?' },
  { id: 'ml15', text: 'Hangimiz daha duygusal ve hemen ağlamaklı olur?' },
  { id: 'ml16', text: 'Hangimiz daha çok telefonda vakit geçirir?' },
  { id: 'ml17', text: 'Hangimiz tatil planını önceden yapan taraf?' },
  { id: 'ml18', text: 'Hangimiz daha spontane?' },
  { id: 'ml19', text: 'Hangimiz daha çok kahve içer?' },
  { id: 'ml20', text: 'Hangimiz alışverişte daha çok zaman harcar?' },
  { id: 'ml21', text: 'Hangimiz daha güzel yemek yapar?' },
  { id: 'ml22', text: 'Hangimiz daha çok üşür?' },
  { id: 'ml23', text: 'Hangimiz sabahları daha zor uyanır?' },
  { id: 'ml24', text: 'Hangimiz daha çok özler?' },
  { id: 'ml25', text: 'Hangimiz daha çok iltifat eder?' },
  { id: 'ml26', text: 'Hangimiz tartışmada daha çabuk yumuşar?' },
  { id: 'ml27', text: 'Hangimiz diziyi tek başına izleyip spoiler verir?' },
  { id: 'ml28', text: 'Hangimiz eski mesajlarımızı daha çok okur?' },
  { id: 'ml29', text: 'Hangimiz daha çok rüya görüp sabah anlatır?' },
  { id: 'ml30', text: 'Hangimiz daha dağınık?' },
  { id: 'ml31', text: 'Hangimiz daha çok dedikodu toplar?' },
  { id: 'ml32', text: 'Hangimiz daha cesur ve adrenalin sever?' },
  { id: 'ml33', text: 'Hangimiz daha çok müzik dinler?' },
  { id: 'ml34', text: 'Hangimiz daha sabırlı?' },
  { id: 'ml35', text: 'Hangimiz daha çok para harcar?' },
  { id: 'ml36', text: 'Hangimiz özel tarihleri daha iyi hatırlar?' },
  { id: 'ml37', text: 'Hangimiz daha çok sarılmak ister?' },
  { id: 'ml38', text: 'Hangimiz kedi/köpek görünce hemen sevmeye koşar?' },
  { id: 'ml39', text: 'Hangimiz daha kötü şaka yapar?' },
  { id: 'ml40', text: 'Hangimiz daha çok "fark etmez, sen seç" der?' },
  { id: 'ml41', text: 'Hangimiz daha çok heyecandan uykusuz kalır?' },
  { id: 'ml42', text: 'Hangimiz daha kıvrak dans eder?' },
  { id: 'ml43', text: 'Hangimiz korku filminde daha çok korkar?' },
  { id: 'ml44', text: 'Hangimiz daha iyi sır tutar?' },
  { id: 'ml45', text: 'Hangimiz daha çok selfie ister?' },
  { id: 'ml46', text: 'Hangimiz araba sürerken daha çok şarkı söyler?' },
  { id: 'ml47', text: 'Hangimiz daha çok "keşke şimdi yanında olsam" der?' },
  { id: 'ml48', text: 'Hangimiz hasta olunca daha çok nazlanır?' },
  { id: 'ml49', text: 'Hangimiz ilk "seni özledim" mesajını atar?' },
  { id: 'ml50', text: 'Hangimiz daha çok hayal kurar?' },
  { id: 'ml51', text: 'Hangimiz daha çok komik ses kaydı atar?' },
  { id: 'ml52', text: 'Hangimiz restoran menüsünde en uzun karar verir?' },
  { id: 'ml53', text: 'Hangimiz daha çok evcimen?' },
  { id: 'ml54', text: 'Hangimiz diğerini daha çok şımartır?' },
  { id: 'ml55', text: 'Hangimiz daha çok âşık? (Hadi bakalım!)' },
];

// ============================================================================
// "DOĞRULUK MU CESARET Mİ?" (90 cards across 3 tiers)
// ============================================================================
export type TruthOrDareTier = 'sweet' | 'fun' | 'bold';

export interface TruthOrDareCard {
  id: string;
  type: 'truth' | 'dare';
  tier: TruthOrDareTier;
  text: string;
}

export const TOD_TIERS: Array<{ id: 'all' | TruthOrDareTier; label: string }> = [
  { id: 'all', label: 'Karışık ✨' },
  { id: 'sweet', label: 'Tatlı 🌸' },
  { id: 'fun', label: 'Eğlenceli 😂' },
  { id: 'bold', label: 'Cesur 🔥' },
];

export const TRUTH_OR_DARE_CARDS: TruthOrDareCard[] = [
  // SWEET TRUTH (15)
  { id: 'st1', type: 'truth', tier: 'sweet', text: 'Beni ilk gördüğün an aklından geçen ilk şey neydi?' },
  { id: 'st2', type: 'truth', tier: 'sweet', text: 'Bende seni en çok etkileyen küçük detay nedir?' },
  { id: 'st3', type: 'truth', tier: 'sweet', text: 'Birlikte geçirdiğimiz en huzurlu ânımız hangisiydi?' },
  { id: 'st4', type: 'truth', tier: 'sweet', text: 'Bana hiç söylemediğin ama her zaman hissettiğin tatlı bir şey?' },
  { id: 'st5', type: 'truth', tier: 'sweet', text: 'Hangi şarkı çaldığında gözünün önüne direkt ben geliyorum?' },
  { id: 'st6', type: 'truth', tier: 'sweet', text: 'Benim gülüşüm sana neyi hatırlatıyor?' },
  { id: 'st7', type: 'truth', tier: 'sweet', text: 'İlk el ele tutuştuğumuzda kalbin hızlı atmış mıydı?' },
  { id: 'st8', type: 'truth', tier: 'sweet', text: 'Sence beni en özel kılan özelliğim ne?' },
  { id: 'st9', type: 'truth', tier: 'sweet', text: 'Beni özlediğinde en çok ne yapıyorsun?' },
  { id: 'st10', type: 'truth', tier: 'sweet', text: 'İkimizin en sevdiğin fotoğrafı hangisi ve neden?' },
  { id: 'st11', type: 'truth', tier: 'sweet', text: 'Sana yaptığım ve unutamadığın en küçük iyilik neydi?' },
  { id: 'st12', type: 'truth', tier: 'sweet', text: 'Gelecekte en çok hangi ânımızı yaşamak için sabırsızlanıyorsun?' },
  { id: 'st13', type: 'truth', tier: 'sweet', text: 'Yanımdayken kendini nasıl tarif edersin?' },
  { id: 'st14', type: 'truth', tier: 'sweet', text: 'Benim sesimde en sevdiğin ton hangisi?' },
  { id: 'st15', type: 'truth', tier: 'sweet', text: 'Bugün bana teşekkür etmek istediğin bir şey var mı?' },

  // SWEET DARE (15)
  { id: 'sd1', type: 'dare', tier: 'sweet', text: '20 saniye boyunca hiç gülmeden gözlerimin içine bak.' },
  { id: 'sd2', type: 'dare', tier: 'sweet', text: 'Bana şu an kalbinden geçen 3 tatlı iltifatı ardı ardına söyle.' },
  { id: 'sd3', type: 'dare', tier: 'sweet', text: '10 saniye boyunca bana kocaman, sımsıkı sarıl.' },
  { id: 'sd4', type: 'dare', tier: 'sweet', text: 'İlk buluşmamızı 15 saniyede en romantik hâliyle anlat.' },
  { id: 'sd5', type: 'dare', tier: 'sweet', text: 'Beni alnımdan ya da yanağımdan öp ve "iyi ki" de.' },
  { id: 'sd6', type: 'dare', tier: 'sweet', text: 'Bir sonraki buluşmamız için minik bir söz ver.' },
  { id: 'sd7', type: 'dare', tier: 'sweet', text: 'Galerinden benimle ilgili en sevdiğin kareyi şimdi göster.' },
  { id: 'sd8', type: 'dare', tier: 'sweet', text: 'Elime bakıp avucuma hayali bir kalp çiz.' },
  { id: 'sd9', type: 'dare', tier: 'sweet', text: 'Kulağıma gizlice en sevdiğin "biz" anısını fısılda.' },
  { id: 'sd10', type: 'dare', tier: 'sweet', text: 'Şu an bu sitenin "Seni Düşündüm" butonundan tatlı bir not gönder.' },
  { id: 'sd11', type: 'dare', tier: 'sweet', text: 'Beni anlatan tek bir şiir dizesi uydur.' },
  { id: 'sd12', type: 'dare', tier: 'sweet', text: 'Bir sonraki kahve veya tatlımızı ısmarlama sözü ver.' },
  { id: 'sd13', type: 'dare', tier: 'sweet', text: 'Bana en tatlı bebek sesinle "seni çok seviyorum" de.' },
  { id: 'sd14', type: 'dare', tier: 'sweet', text: 'Aklına ilk gelen 3 gelecek hayalimizi say.' },
  { id: 'sd15', type: 'dare', tier: 'sweet', text: 'Şimdi birlikte hemen şipşak bir selfie çekin!' },

  // FUN TRUTH (15)
  { id: 'ft1', type: 'truth', tier: 'fun', text: 'İlk mesajlaştığımızda bana dair yaptığın en komik yorum neydi?' },
  { id: 'ft2', type: 'truth', tier: 'fun', text: 'Benim en garip ama tatlı bulduğun alışkanlığım ne?' },
  { id: 'ft3', type: 'truth', tier: 'fun', text: 'Beni kıskanıp çaktırmadığın komik bir anın var mı?' },
  { id: 'ft4', type: 'truth', tier: 'fun', text: 'Mesajımı görüp üşendiğin için geç cevap verdiğin oldu mu?' },
  { id: 'ft5', type: 'truth', tier: 'fun', text: 'Benim yaptığım en kötü espri hangisiydi?' },
  { id: 'ft6', type: 'truth', tier: 'fun', text: 'Telefonda beni hangi gizli lakapla kaydederdin?' },
  { id: 'ft7', type: 'truth', tier: 'fun', text: 'Birlikteyken yaşadığın en utandırıcı/komik an?' },
  { id: 'ft8', type: 'truth', tier: 'fun', text: 'Yaptığım yemeklerden veya seçimlerimden beğenmeyip belli etmediğin oldu mu?' },
  { id: 'ft9', type: 'truth', tier: 'fun', text: 'En son ne zaman benden gizli bir şey atıştırdın?' },
  { id: 'ft10', type: 'truth', tier: 'fun', text: 'Hangi huyuma bazen sinir olup sonra hemen gülüyorsun?' },
  { id: 'ft11', type: 'truth', tier: 'fun', text: 'Bir günlüğüne ben olsan ilk kimi arar ya da ne yapardın?' },
  { id: 'ft12', type: 'truth', tier: 'fun', text: 'Ben uyurken ya da dalgınken yaptığım komik bir şey fark ettin mi?' },
  { id: 'ft13', type: 'truth', tier: 'fun', text: 'Aramızda sence en çok kim drama çıkarıyor?' },
  { id: 'ft14', type: 'truth', tier: 'fun', text: 'İlk buluşmada heyecandan yaptığın sakarlık neydi?' },
  { id: 'ft15', type: 'truth', tier: 'fun', text: 'Bana aldığın ya da almak istediğin en saçma hediye fikri neydi?' },

  // FUN DARE (15)
  { id: 'fd1', type: 'dare', tier: 'fun', text: '15 saniye boyunca benim taklidimi yap (en sevdiğim cümlelerimle!).' },
  { id: 'fd2', type: 'dare', tier: 'fun', text: 'Ağzın kapalıyken bir şarkı mırıldan, ben tahmin edeyim.' },
  { id: 'fd3', type: 'dare', tier: 'fun', text: 'Şu an kameraya en komik suratını yap ve fotoğraf çekin.' },
  { id: 'fd4', type: 'dare', tier: 'fun', text: 'Bana 10 saniyelik dramatik bir dizi oyuncusu gibi "seni özledim" de.' },
  { id: 'fd5', type: 'dare', tier: 'fun', text: 'Son yazdığın 3 mesajı bana sesli olarak oku (dramatik ses tonuyla!).' },
  { id: 'fd6', type: 'dare', tier: 'fun', text: '15 saniye boyunca hiç şarkı çalmadan dans et.' },
  { id: 'fd7', type: 'dare', tier: 'fun', text: 'Sadece emojilerle bana şu anki ruh hâlini gönder, ben çevireyim.' },
  { id: 'fd8', type: 'dare', tier: 'fun', text: 'Beni ünlü bir çizgi film karakterine benzet ve taklidini yap.' },
  { id: 'fd9', type: 'dare', tier: 'fun', text: 'Gözlerini kapatıp sadece dokunarak yüzümdeki 3 noktayı tahmin et.' },
  { id: 'fd10', type: 'dare', tier: 'fun', text: 'Ayağa kalkıp bana küçük bir moda defilesi yürüyüşü yap.' },
  { id: 'fd11', type: 'dare', tier: 'fun', text: 'En sevdiğim şarkının nakaratını opera sanatçısı gibi söyle.' },
  { id: 'fd12', type: 'dare', tier: 'fun', text: '10 saniye içinde bana 5 farklı sevimli yüz ifadesi göster.' },
  { id: 'fd13', type: 'dare', tier: 'fun', text: 'Bugünkü yemeğimizi veya atıştırmalığımızı sen seç ve getir.' },
  { id: 'fd14', type: 'dare', tier: 'fun', text: 'Rastgele bir kelime seçip benimle ilgili 1 cümlelik haber bülteni sun.' },
  { id: 'fd15', type: 'dare', tier: 'fun', text: 'Bana en saçma iltifatı bulup ciddi ciddi söyle.' },

  // BOLD TRUTH (15)
  { id: 'bt1', type: 'truth', tier: 'bold', text: 'Bana ilk ne zaman gerçekten âşık olduğunu anladın?' },
  { id: 'bt2', type: 'truth', tier: 'bold', text: 'İlişkimizde söylemeye çekindiğin ama hep aklında olan bir dileğin var mı?' },
  { id: 'bt3', type: 'truth', tier: 'bold', text: 'Bir anlığına gururunu kenara bıraksan benden en çok ne isterdin?' },
  { id: 'bt4', type: 'truth', tier: 'bold', text: 'Beni en çok hangi anımda aşırı çekici buldun?' },
  { id: 'bt5', type: 'truth', tier: 'bold', text: 'İlişkimizde sence şimdiye kadar en cesur adımımız neydi?' },
  { id: 'bt6', type: 'truth', tier: 'bold', text: 'Bana dair hâlâ çok merak edip soramadığın bir soru?' },
  { id: 'bt7', type: 'truth', tier: 'bold', text: 'Tartışmamızda sonradan "aslında ben haksızmışım" dediğin an?' },
  { id: 'bt8', type: 'truth', tier: 'bold', text: 'Sence beni en çok hangi davranışım seni kaybederim diye korkutur?' },
  { id: 'bt9', type: 'truth', tier: 'bold', text: 'Eski ilişkilerinden veya geçmişinden öğrendiğin ve bize iyi gelen en önemli şey?' },
  { id: 'bt10', type: 'truth', tier: 'bold', text: 'Benimle ilgili kurduğun en iddialı gelecek hayali nedir?' },
  { id: 'bt11', type: 'truth', tier: 'bold', text: 'Bana söylediğin ama o an tam emin olmadığın bir cümle oldu mu?' },
  { id: 'bt12', type: 'truth', tier: 'bold', text: 'Beni en çok ne zaman kıskandın, dürüstçe anlat!' },
  { id: 'bt13', type: 'truth', tier: 'bold', text: 'İlişkimizde tek bir kural koyacak olsan bu ne olurdu?' },
  { id: 'bt14', type: 'truth', tier: 'bold', text: 'Hangi anda sana "keşke daha çok sarılsam" diye geçiyor içinden?' },
  { id: 'bt15', type: 'truth', tier: 'bold', text: 'Bu gece tek bir dileğin hemen gerçek olsa benimle ne yapmak isterdin?' },

  // BOLD DARE (15)
  { id: 'bd1', type: 'dare', tier: 'bold', text: 'Bana 30 saniye boyunca aralıksız gözlerime bakıp seni neden sevdiğimi tahmin et.' },
  { id: 'bd2', type: 'dare', tier: 'bold', text: 'Aklındaki en romantik hayali şimdi hiç utanmadan açıkça anlat.' },
  { id: 'bd3', type: 'dare', tier: 'bold', text: 'Sana 20 saniye veriyorum — beni gülümsetecek en cesur iltifatı söyle!' },
  { id: 'bd4', type: 'dare', tier: 'bold', text: 'Bu hafta bana özel bir randevu planla ve saatini şimdi belirle.' },
  { id: 'bd5', type: 'dare', tier: 'bold', text: 'Bana şu an 15 saniyelik bir sesli not kaydet (geleceğe hatıra!).' },
  { id: 'bd6', type: 'dare', tier: 'bold', text: 'Beni 10 saniye kulağıma sadece fısıldayarak öv.' },
  { id: 'bd7', type: 'dare', tier: 'bold', text: 'Telefonda rehberde beni geçici olarak 1 günlüğüne en romantik isimle kaydet.' },
  { id: 'bd8', type: 'dare', tier: 'bold', text: 'Bir sonraki buluşmamızda seçeceğim tek bir isteğime "tamam" de.' },
  { id: 'bd9', type: 'dare', tier: 'bold', text: 'Şimdi "Zaman Kapsülüne Mektup"a bana gelecek yıl açılacak 3 cümlelik not bırak.' },
  { id: 'bd10', type: 'dare', tier: 'bold', text: 'El ele 1 dakika boyunca hiç telefonlara bakmadan sadece sohbet et.' },
  { id: 'bd11', type: 'dare', tier: 'bold', text: 'İlk buluşmamızdaki gibi bana yeniden çıkma / randevu teklif et!' },
  { id: 'bd12', type: 'dare', tier: 'bold', text: 'Bana bu anı anlatan tek cümlelik cesur bir itiraf yazıp gönder.' },
  { id: 'bd13', type: 'dare', tier: 'bold', text: 'Şu an aklındaki en güzel öpücük ya da sarılma hayalini 10 saniyede söyle.' },
  { id: 'bd14', type: 'dare', tier: 'bold', text: 'Yarına kadar bana hiç söylemediğin 3 yeni iltifat bulacağına söz ver.' },
  { id: 'bd15', type: 'dare', tier: 'bold', text: 'İçindeki en büyük korkuyu tek cümleyle paylaşıp elimden tut.' },
];

// ============================================================================
// "5 SANİYE YARIŞMASI" (60 fast-paced couple prompts)
// ============================================================================
export const FIVE_SECOND_PROMPTS: string[] = [
  'Bende en sevdiğin 3 özelliği say!',
  'Birlikte gitmek istediğin 3 şehir!',
  'Birlikte yemek istediğimiz 3 yemek!',
  'Beni anlatan 3 kelime!',
  'İlk aklına gelen 3 romantik film!',
  'Bana söyleyebileceğin 3 tatlı lakap!',
  'Birlikte yaşadığımız 3 güzel anı!',
  'En sevdiğin 3 tatlı çeşidi!',
  'Bizi anlatan 3 şarkı!',
  'Birlikte yapabileceğimiz 3 hafta sonu planı!',
  'Yağmurlu günde yapılabilecek 3 aktivite!',
  'Benim en çok kullandığım 3 kelime!',
  'Hediye olarak beni mutlu edecek 3 şey!',
  'Tatil valizine mutlaka koyacağımız 3 şey!',
  'Birlikte izlediğimiz 3 film veya dizi!',
  'En sevdiğin 3 kahve/içecek çeşidi!',
  'Evde baş başa oynanabilecek 3 oyun!',
  'Birlikte denemek istediğin 3 yeni spor/hobi!',
  'Beni en çok güldüren 3 şey!',
  'Gelecekteki evimizde olmasını istediğin 3 şey!',
  'Yaz tatilinde yapılacak 3 şey!',
  'Kış tatilinde yapılacak 3 şey!',
  'En sevdiğin 3 meyve!',
  'Bana sarılmak için 3 bahane!',
  'İlk buluşmada dikkatini çeken 3 şey!',
  'Gezmek istediğimiz 3 ülke!',
  'Sabah kahvaltısında olması gereken 3 şey!',
  'Gece geç saatte yenen 3 atıştırmalık!',
  'Sana huzur veren 3 ses!',
  'En sevdiğin 3 çiçek!',
  'Sinemada mutlaka alınan 3 şey!',
  'Fotoğraf çekilecek 3 güzel yer!',
  'Piknik sepetine konacak 3 şey!',
  'Beni tarif eden 3 emoji!',
  'Birlikte kutlamayı sevdiğin 3 özel gün!',
  'Sevgilinin yüzünde en sevdiğin 3 detay!',
  'Çok sinirliyken seni sakinleştiren 3 şey!',
  'Dünyada en çok merak ettiğin 3 yemek!',
  'Uzun araba yolculuğunda yapılacak 3 şey!',
  'Beni kıskandığım 3 şey (dürüst ol 😂)!',
  'En sevdiğin 3 dondurma aroması!',
  'Romantik bir akşamda mutlaka olacak 3 detay!',
  'Bana sıkça söylediğim 3 cümle!',
  'Deniz kenarında yapılacak 3 şey!',
  'En çok sevdiğin 3 renk!',
  'Birlikte bakmak istediğimiz 3 manzara!',
  'Beni en çok şımartacak 3 sürpriz!',
  'Doğum günümde yapabileceğimiz 3 plan!',
  'Uykun gelince yaptığın 3 hareket!',
  'En sevdiğin 3 şarkıcı/grup!',
  'İlk fırsatta yapacağımız 3 küçük kaçamak!',
  'Birlikte yapmayı sevdiğimiz 3 alışveriş kalemi!',
  'Çocukken en sevdiğin 3 çizgi film!',
  'Bana teşekkür etmek istediğin 3 şey!',
  'Birlikte aşacağımız 3 zorluk veya hedef!',
  'Gece gökyüzünde görmek istediğin 3 şey!',
  'Telefonunda en çok açtığın 3 uygulama!',
  'Çantanda her zaman olan 3 şey!',
  'Mutfakta birlikte pişirebileceğimiz 3 şey!',
  'Yarın hiç iş/okul olmasa yapacağımız 3 şey!',
];

// ============================================================================
// "CÜMLEMİ TAMAMLA" (75 half-sentences across 5 categories)
// ============================================================================
export type SentenceCategory =
  | 'all'
  | 'taha'
  | 'asude'
  | 'funny'
  | 'romantic'
  | 'wild'
  | 'custom'
  | 'waiting';

export interface SentencePromptItem {
  id: string;
  category: 'taha' | 'asude' | 'funny' | 'romantic' | 'wild';
  prompt: string;
}

export const SENTENCE_CATEGORIES: Array<{
  id: Exclude<SentenceCategory, 'custom' | 'waiting'>;
  label: string;
}> = [
  { id: 'all', label: 'Tümü' },
  { id: 'taha', label: 'Taha Hakkında 💙' },
  { id: 'asude', label: 'Asude Hakkında 💕' },
  { id: 'funny', label: 'Biz & Komik 😂' },
  { id: 'romantic', label: 'Romantik & Derin 🌙' },
  { id: 'wild', label: 'Çılgın Senaryolar 🎲' },
];

export const FINISH_SENTENCE_PROMPTS: SentencePromptItem[] = [
  // Taha Hakkında (15)
  { id: 'th1', category: 'taha', prompt: 'Taha sabah uyanınca ilk olarak...' },
  { id: 'th2', category: 'taha', prompt: 'Taha çok acıktığında bir anda...' },
  { id: 'th3', category: 'taha', prompt: 'Taha kıskandığında çaktırmadan...' },
  { id: 'th4', category: 'taha', prompt: 'Taha Asude’yi görünce hemen...' },
  { id: 'th5', category: 'taha', prompt: 'Taha’nın en sevdiği bahane genellikle...' },
  { id: 'th6', category: 'taha', prompt: 'Taha sinirlenince onu saniyede yumuşatan şey...' },
  { id: 'th7', category: 'taha', prompt: 'Taha mesaj yazarken hep...' },
  { id: 'th8', category: 'taha', prompt: 'Taha bir kafede menüyü açınca kesin...' },
  { id: 'th9', category: 'taha', prompt: 'Taha’nın gizlice çok sevdiği şey aslında...' },
  { id: 'th10', category: 'taha', prompt: 'Taha mutlu olunca belli etmeden...' },
  { id: 'th11', category: 'taha', prompt: 'Taha film izlerken 20. dakikada...' },
  { id: 'th12', category: 'taha', prompt: 'Taha romantik bir sürpriz yapmaya çalışınca...' },
  { id: 'th13', category: 'taha', prompt: 'Taha’nın en sık kurduğu cümle...' },
  { id: 'th14', category: 'taha', prompt: 'Taha telefonu eline aldığında ilk...' },
  { id: 'th15', category: 'taha', prompt: 'Taha’nın en tatlı garip alışkanlığı...' },

  // Asude Hakkında (15)
  { id: 'as1', category: 'asude', prompt: 'Asude sabah uyanınca ilk olarak...' },
  { id: 'as2', category: 'asude', prompt: 'Asude trip atmaya başlayınca...' },
  { id: 'as3', category: 'asude', prompt: 'Asude çok heyecanlandığında bir anda...' },
  { id: 'as4', category: 'asude', prompt: 'Asude Taha’ya kızsa bile 5 dakika sonra...' },
  { id: 'as5', category: 'asude', prompt: 'Asude fotoğraf çekilirken kesin...' },
  { id: 'as6', category: 'asude', prompt: 'Asude’nin "fark etmez" demesi aslında...' },
  { id: 'as7', category: 'asude', prompt: 'Asude tatlı görünce gözleri hemen...' },
  { id: 'as8', category: 'asude', prompt: 'Asude alışverişte "sadece bakacağım" deyip...' },
  { id: 'as9', category: 'asude', prompt: 'Asude üşüyünce hemen...' },
  { id: 'as10', category: 'asude', prompt: 'Asude’nin en tatlı sakarlık hâli...' },
  { id: 'as11', category: 'asude', prompt: 'Asude dedikodu anlatmaya başlarken ilk...' },
  { id: 'as12', category: 'asude', prompt: 'Asude uykusu gelince birden...' },
  { id: 'as13', category: 'asude', prompt: 'Asude’yi anında güldüren şey...' },
  { id: 'as14', category: 'asude', prompt: 'Asude kahvesini eline alınca...' },
  { id: 'as15', category: 'asude', prompt: 'Asude’nin en çok yakıştığı an...' },

  // Biz & Komik (15)
  { id: 'fn1', category: 'funny', prompt: 'Bizi dışarıdan izleyen biri ilk olarak...' },
  { id: 'fn2', category: 'funny', prompt: 'İkimiz aynı anda acıkınca ortam...' },
  { id: 'fn3', category: 'funny', prompt: 'Bizim en saçma tartışma konumuz genelde...' },
  { id: 'fn4', category: 'funny', prompt: 'Restoranda ne yiyeceğimize karar verirken...' },
  { id: 'fn5', category: 'funny', prompt: 'İkimiz mutfağa girsek 10 dakika sonra...' },
  { id: 'fn6', category: 'funny', prompt: 'Bizi en iyi özetleyen 3 kelimelik kaos...' },
  { id: 'fn7', category: 'funny', prompt: 'Aramızda "5 dakikaya çıkıyorum" demek aslında...' },
  { id: 'fn8', category: 'funny', prompt: 'İkimiz aynı şarkıyı arabada söylesek...' },
  { id: 'fn9', category: 'funny', prompt: 'Telefondan ayrı kaldığımızda ikimiz de...' },
  { id: 'fn10', category: 'funny', prompt: 'Bizim ilişkimizin gizli parolası bence...' },
  { id: 'fn11', category: 'funny', prompt: 'Birlikte dizi seçmeye çalışınca genellikle...' },
  { id: 'fn12', category: 'funny', prompt: 'Fotoğraf çekerken "bunu çekmeden yemeyelim" dediğimizde...' },
  { id: 'fn13', category: 'funny', prompt: 'Bizim birlikte en çok güldüğümüz saçma şey...' },
  { id: 'fn14', category: 'funny', prompt: 'Kısa süreliğine konuşmayıp sonra barıştığımızda...' },
  { id: 'fn15', category: 'funny', prompt: 'İkimiz bir yarışmaya katılsak kesin elenme sebebimiz...' },

  // Romantik & Derin (15)
  { id: 'rm1', category: 'romantic', prompt: 'Senin yanında kendimi en çok...' },
  { id: 'rm2', category: 'romantic', prompt: 'Beni sana tekrar tekrar âşık eden şey...' },
  { id: 'rm3', category: 'romantic', prompt: 'İlk el ele tutuştuğumuzda içimden...' },
  { id: 'rm4', category: 'romantic', prompt: 'Bana göre bizim hikâyemizin en güzel bölümü...' },
  { id: 'rm5', category: 'romantic', prompt: 'Seni en çok özlediğim anlarda aklıma...' },
  { id: 'rm6', category: 'romantic', prompt: 'Sana bir gün sürpriz yapsam içinde mutlaka...' },
  { id: 'rm7', category: 'romantic', prompt: 'Yıllar sonra bu günü hatırladığımda ilk...' },
  { id: 'rm8', category: 'romantic', prompt: 'Gözlerinin içine baktığımda hissettiğim şey...' },
  { id: 'rm9', category: 'romantic', prompt: 'Birlikte yaşlanırken en çok...' },
  { id: 'rm10', category: 'romantic', prompt: 'Senden duyduğumda eridiğim o cümle...' },
  { id: 'rm11', category: 'romantic', prompt: 'Kötü bir günümde bana en iyi gelen şeyin...' },
  { id: 'rm12', category: 'romantic', prompt: 'Seninle aynı evde yaşasak sabahlarımız...' },
  { id: 'rm13', category: 'romantic', prompt: 'Sana hiç unutamayacağım bir teşekkür borcum var çünkü...' },
  { id: 'rm14', category: 'romantic', prompt: 'Birlikte izlediğimiz en huzurlu an...' },
  { id: 'rm15', category: 'romantic', prompt: 'Aşkımızın bana öğrettiği en güzel şey...' },

  // Çılgın Senaryolar (15)
  { id: 'wl1', category: 'wild', prompt: 'Yarın ikimize 10 milyon TL çıksa ilk olarak...' },
  { id: 'wl2', category: 'wild', prompt: 'Bir anda ıssız bir adaya düşsek ilk...' },
  { id: 'wl3', category: 'wild', prompt: 'Bir günlüğüne görünmez olsak ikimiz...' },
  { id: 'wl4', category: 'wild', prompt: 'Zaman makinemiz olsa ilk gideceğimiz tarih...' },
  { id: 'wl5', category: 'wild', prompt: 'Bizi anlatan Netflix dizisinin ilk bölüm adı...' },
  { id: 'wl6', category: 'wild', prompt: 'Yarın sabah kendimizi Tokyo’da bulsak ilk...' },
  { id: 'wl7', category: 'wild', prompt: 'İkimizin de süper gücü olsa benimki...' },
  { id: 'wl8', category: 'wild', prompt: 'Birlikte bir dükkân açsak satacağımız şey...' },
  { id: 'wl9', category: 'wild', prompt: 'Gece 03:00’te evden kaçıp yapacağımız en deli şey...' },
  { id: 'wl10', category: 'wild', prompt: 'Zombi istilası çıksa Taha ve Asude’nin planı...' },
  { id: 'wl11', category: 'wild', prompt: 'Bir günlüğüne tüm kurallar kalksa birlikte...' },
  { id: 'wl12', category: 'wild', prompt: 'Birlikte şarkı çıkarsak grubumuzun adı...' },
  { id: 'wl13', category: 'wild', prompt: 'Bir hafta boyunca hiç telefonumuz olmasa...' },
  { id: 'wl14', category: 'wild', prompt: 'Ünlü olsak magazin başlığımız kesin...' },
  { id: 'wl15', category: 'wild', prompt: 'Uzaya gitme şansımız olsa yanımıza alacağımız tek şey...' },
];

// ============================================================================
// "1'DEN 10'A PUANLA" (75 topics across 5 categories)
// ============================================================================
export type RateCategory =
  | 'all'
  | 'food'
  | 'love'
  | 'daily'
  | 'hottakes'
  | 'travel'
  | 'custom'
  | 'waiting';

export interface RateTopicItem {
  id: string;
  category: 'food' | 'love' | 'daily' | 'hottakes' | 'travel';
  topic: string;
  emoji: string;
}

export const RATE_CATEGORIES: Array<{
  id: Exclude<RateCategory, 'custom' | 'waiting'>;
  label: string;
}> = [
  { id: 'all', label: 'Tümü' },
  { id: 'food', label: 'Yemek & Lezzet 🍕' },
  { id: 'love', label: 'İlişki & Aşk 💕' },
  { id: 'daily', label: 'Günlük Hayat ☕' },
  { id: 'hottakes', label: 'Hot Takes 🔥' },
  { id: 'travel', label: 'Tatil & Eğlence ✈️' },
];

export const RATE_SCALE_TOPICS: RateTopicItem[] = [
  // Yemek & Lezzet (15)
  { id: 'fd1', category: 'food', emoji: '🍍', topic: 'Ananaslı pizza' },
  { id: 'fd2', category: 'food', emoji: '🍦', topic: 'Kışın dondurma yemek' },
  { id: 'fd3', category: 'food', emoji: '🥣', topic: 'Gece 03:00’te çorba içmek' },
  { id: 'fd4', category: 'food', emoji: '🍟', topic: 'Patates kızartmasını dondurmaya batırmak' },
  { id: 'fd5', category: 'food', emoji: '🍣', topic: 'Sushi ve çiğ balık' },
  { id: 'fd6', category: 'food', emoji: '🌯', topic: 'Çiğ köfte + bol acı sos' },
  { id: 'fd7', category: 'food', emoji: '🍳', topic: 'Pazar günü uzun serpme kahvaltı' },
  { id: 'fd8', category: 'food', emoji: '☕', topic: 'Şekersiz sade Türk kahvesi' },
  { id: 'fd9', category: 'food', emoji: '🍫', topic: 'Tatlıdan sonra hemen tuzlu yemek' },
  { id: 'fd10', category: 'food', emoji: '🍜', topic: 'Hazır noodle gecesi' },
  { id: 'fd11', category: 'food', emoji: '🧄', topic: 'Sarımsaklı sos ve bol soğan' },
  { id: 'fd12', category: 'food', emoji: '🥞', topic: 'Akşam yemeği yerine kahvaltı yemek' },
  { id: 'fd13', category: 'food', emoji: '🧋', topic: 'Bubble tea / soğuk süslü içecekler' },
  { id: 'fd14', category: 'food', emoji: '🍕', topic: 'Ertesi gün soğuk pizza yemek' },
  { id: 'fd15', category: 'food', emoji: '🥒', topic: 'Turşu suyu içmek' },

  // İlişki & Aşk (15)
  { id: 'lv1', category: 'love', emoji: '👯', topic: 'Çift kombini (uyumlu kıyafet) giymek' },
  { id: 'lv2', category: 'love', emoji: '💐', topic: 'Durup dururken sürpriz çiçek almak' },
  { id: 'lv3', category: 'love', emoji: '💌', topic: 'Uzun el yazısı aşk mektubu' },
  { id: 'lv4', category: 'love', emoji: '📱', topic: 'Günde 10 kez görüntülü aramak' },
  { id: 'lv5', category: 'love', emoji: '🎬', topic: 'Aynı filmi 5. kez birlikte izlemek' },
  { id: 'lv6', category: 'love', emoji: '🌧️', topic: 'Yağmurda şemsiyesiz yürümek' },
  { id: 'lv7', category: 'love', emoji: '🤗', topic: 'Baş başayken hiç konuşmadan sarılmak' },
  { id: 'lv8', category: 'love', emoji: '🎂', topic: 'Her ay dönümünü kutlamak' },
  { id: 'lv9', category: 'love', emoji: '📸', topic: 'Her buluşmada 50 tane selfie çekmek' },
  { id: 'lv10', category: 'love', emoji: '🐾', topic: 'Birlikte kedi veya köpek sahiplenmek' },
  { id: 'lv11', category: 'love', emoji: '🌅', topic: 'Alarm kurup gün doğumunu izlemek' },
  { id: 'lv12', category: 'love', emoji: '🎶', topic: 'Birbirine özel playlist hazırlamak' },
  { id: 'lv13', category: 'love', emoji: '🔐', topic: 'Birbirinin telefon şifresini bilmek' },
  { id: 'lv14', category: 'love', emoji: '🕯️', topic: 'Evde mum ışığında akşam yemeği' },
  { id: 'lv15', category: 'love', emoji: '💬', topic: 'Küçük meseleleri o an hemen konuşmak' },

  // Günlük Hayat (15)
  { id: 'dl1', category: 'daily', emoji: '⏰', topic: 'Sabah 06:00’da dinç uyanmak' },
  { id: 'dl2', category: 'daily', emoji: '🎧', topic: 'Sesli mesajı 2x hızda dinlemek' },
  { id: 'dl3', category: 'daily', emoji: '🛏️', topic: 'Hafta sonu öğlene kadar yatakta kalmak' },
  { id: 'dl4', category: 'daily', emoji: '🧹', topic: 'Müzik açıp deli gibi ev temizlemek' },
  { id: 'dl5', category: 'daily', emoji: '🛒', topic: 'Gece yarısı online sepete bir şeyler eklemek' },
  { id: 'dl6', category: 'daily', emoji: '📞', topic: 'Mesaj yerine direkt telefon açmak' },
  { id: 'dl7', category: 'daily', emoji: '📚', topic: 'Yağmurlu günde kitap okumak' },
  { id: 'dl8', category: 'daily', emoji: '🏋️', topic: 'Birlikte spora / koşuya gitmek' },
  { id: 'dl9', category: 'daily', emoji: '🎮', topic: 'Saatlerce bilgisayar / konsol oyunu oynamak' },
  { id: 'dl10', category: 'daily', emoji: '😴', topic: 'Öğleden sonra 20 dakikalık şekerleme' },
  { id: 'dl11', category: 'daily', emoji: '🚗', topic: 'Gece amaçsızca arabayla turlamak' },
  { id: 'dl12', category: 'daily', emoji: '🛍️', topic: 'AVM’de 4 saat mağaza gezmek' },
  { id: 'dl13', category: 'daily', emoji: '📺', topic: 'Gündüz kuşağı veya reality show izlemek' },
  { id: 'dl14', category: 'daily', emoji: '🧦', topic: 'Çorapla uyumak' },
  { id: 'dl15', category: 'daily', emoji: '🚿', topic: 'Duşta konser vererek şarkı söylemek' },

  // Hot Takes (15)
  { id: 'ht1', category: 'hottakes', emoji: '⚫', topic: 'Mesajın sonuna nokta (.) koymak' },
  { id: 'ht2', category: 'hottakes', emoji: '👀', topic: 'Görüldü atıp 3 saat sonra cevap vermek' },
  { id: 'ht3', category: 'hottakes', emoji: '😮', topic: 'Diziyi beklemeyip tek başına izlemek' },
  { id: 'ht4', category: 'hottakes', emoji: '🍿', topic: 'Filmden önce sonunu (spoiler) okumak' },
  { id: 'ht5', category: 'hottakes', emoji: '❄️', topic: 'Yazın sıcaktansa kışın dondurucu soğuğunu sevmek' },
  { id: 'ht6', category: 'hottakes', emoji: '🥂', topic: 'Doğum gününü evde pijama ile kutlamak' },
  { id: 'ht7', category: 'hottakes', emoji: '🎤', topic: 'Kalabalıkta karaoke yapmak' },
  { id: 'ht8', category: 'hottakes', emoji: '🤐', topic: 'Büyük tartışmada 10 dk sessiz kalmak' },
  { id: 'ht9', category: 'hottakes', emoji: '🎁', topic: 'Sürpriz hediye yerine direkt link atmak' },
  { id: 'ht10', category: 'hottakes', emoji: '📅', topic: 'Son dakika plan iptal edilince gizlice sevinmek' },
  { id: 'ht11', category: 'hottakes', emoji: '🐾', topic: 'Evcil hayvanla aynı yatakta uyumak' },
  { id: 'ht12', category: 'hottakes', emoji: '🍔', topic: 'İlk buluşmada salaş sokak yemeği yemek' },
  { id: 'ht13', category: 'hottakes', emoji: '📸', topic: 'Tüm özel anları sosyal medyada paylaşmak' },
  { id: 'ht14', category: 'hottakes', emoji: '💸', topic: 'Pahalı eşya yerine deneyime para harcamak' },
  { id: 'ht15', category: 'hottakes', emoji: '👻', topic: 'Korku filmi izleyip sonra ışıkları açık bırakmak' },

  // Tatil & Eğlence (15)
  { id: 'tr1', category: 'travel', emoji: '🎒', topic: 'Hiç plan yapmadan spontane tatile çıkmak' },
  { id: 'tr2', category: 'travel', emoji: '⛺', topic: 'Doğada çadır kurup kamp yapmak' },
  { id: 'tr3', category: 'travel', emoji: '🎡', topic: 'Lunaparkta en korkunç alete binmek' },
  { id: 'tr4', category: 'travel', emoji: '🚐', topic: 'Karavanla 1 aylık ülke turu' },
  { id: 'tr5', category: 'travel', emoji: '🏖️', topic: 'Tüm gün şezlongda sadece uyuyup güneşlenmek' },
  { id: 'tr6', category: 'travel', emoji: '🏛️', topic: 'Tatilde her gün 20 bin adım müze gezmek' },
  { id: 'tr7', category: 'travel', emoji: '⛷️', topic: 'Kış tatilinde kayak ve şömine' },
  { id: 'tr8', category: 'travel', emoji: '🎈', topic: 'Kapadokya’da balona binmek' },
  { id: 'tr9', category: 'travel', emoji: '🚢', topic: 'Uzun tekne turu ve açık deniz' },
  { id: 'tr10', category: 'travel', emoji: '🎸', topic: 'Açık hava festivali & kalabalık konser' },
  { id: 'tr11', category: 'travel', emoji: '🪂', topic: 'Yamaç paraşütü veya bungee jumping' },
  { id: 'tr12', category: 'travel', emoji: '🏨', topic: 'Her şey dahil lüks otel tatili' },
  { id: 'tr13', category: 'travel', emoji: '🎭', topic: 'Tiyatro, sergi ve sakin kültür gecesi' },
  { id: 'tr14', category: 'travel', emoji: '🗺️', topic: 'Google Maps’e bakmadan sokaklarda kaybolmak' },
  { id: 'tr15', category: 'travel', emoji: '✈️', topic: 'Uçakta cam kenarı yerine koridor seçmek' },
];
