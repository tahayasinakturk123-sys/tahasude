# Our Little Universe — Birlikte Biriktirdiğimiz Hayat

İki kişinin birlikte geçirdiği günleri, fotoğraflarını, aktivitelerini, hedeflerini ve geleceğe mektuplarını yıllar boyunca biriktirebileceği romantik, modern ve animasyonlu dijital zaman kapsülü.

## Özellikler

- **Ana Sayfa**: Canlı birliktelik sayacı, 6 hızlı erişim kartı, rastgele & "tarihte bugün" geçmiş anı hatırlatıcısı.
- **Günlük ve Anı Defteri**: Ortak ve kişisel notlar, 5 uzun metin alanı, aktivite & 1–10 puanlama, çoklu fotoğraf albümü (orijinal veya optimize kalite), ruh hâli/şarkı/kelime/emoji, 2 saniye otomatik kaydetme, değişiklik geçmişi (revizyon arşivi), sayfa çevirme animasyonu.
- **Çok Yıllı Anı Takvimi**: Gerçek takvim üzerinden 2027 (365 gün), 2028 (366 gün — artık yıl) ve sonraki tüm yıllar için 5 pastel durumlu takvim.
- **Hedeflerimiz**: 7 kategori, öncelik, ilerleme çubuğu, konfeti animasyonu, tamamlanma hikâyesi & fotoğrafı.
- **Birlikte Yapılacaklar (Spontane)**: Rastgele aktivite öneri çarkı ve hızlı ekleme.
- **Fotoğraf Galerisi**: Masonry düzeni, favoriler ("En Sevdiğimiz Kareler"), yıl/aktivite filtreleme, slayt gösterisi ve açıklama düzenleme.
- **Yıl Sonu Filmi**: Yalnızca gerçek kaydedilmiş anılardan oluşan sinematik sunum, ay atlama, ambiyans müziği veya özel ses yükleme.
- **Geçmiş Yıllar (Zaman Kapsülü)**: Eski verileri kaybetmeden yeni yıl başlatma ve arşivleme.
- **Sürpriz Köşe**: Bize özel sorular, canlı geri sayımlar, bizim şarkılarımız ve **açılma tarihi gelene kadar kilitli** geleceğe mektuplar.
- **Çift Mod Altyapı**: `.env` boşsa tarayıcıda **Yerel Mod (IndexedDB)** ile hemen çalışır; Supabase eklendiğinde **Auth + PostgreSQL RLS + Private Storage + RPC** bulut moduna geçer.

## Kurulum

```bash
npm install
npm run dev
```

## Supabase Bulut Modu (İki Cihazdan Senkron Kullanım)

1. Ücretsiz bir [Supabase](https://supabase.com) projesi oluşturun.
2. SQL Editor içinde [`supabase/schema.sql`](supabase/schema.sql) dosyasını çalıştırın.
3. `.env.example` dosyasını `.env` olarak kopyalayın ve `VITE_SUPABASE_URL` ile `VITE_SUPABASE_ANON_KEY` değerlerini girin.
4. Uygulamayı yeniden başlatın (`npm run dev`). İkinci kişi davet kodu veya `/?invite=KOD` bağlantısıyla ortak alana katılabilir.

## Derleme

```bash
npm run typecheck
npm run build
```
