# PS Turnuva

5 kişilik 2v2 FC turnuvası için iPad ve PC uygulaması (PWA). İnternetsiz çalışır, veriler cihazda kalır.

## Kurallar (uygulamada sabit)
- Tur = 15 maç: 10 ikilinin her biri, karşısına çıkabilecek 3 ikiliyle birer kez.
- Herkes 12 oynar, 3 oturur. Oturma sırası kurayla belirlenir ve 3 blokta tekrarlanır → herkes 4 maç oynar, 1 maç dinlenir.
- Yeni tur, önceki turun son maçında oturan kişiyle başlamaz.
- Tur başında oturma sırası ve eşleşmeler belli olur. Takımlar, maç ekranında "Kura çek"e basılınca o anki havuzdan tamamen rastgele çekilir (aynı maçta aynı takım hariç) ve hemen kaydedilir. Reroll yok: geri al, yenileme ya da eski yedek takımları yeniden çektirmez.
- Sonuç: sadece kazanan. Galibiyet 3 puan, bireysel puan durumu.
- Para: kazanan ikilinin her biri kaybeden taraftan "maç başı kişi başı" tutarı alır. Tutar başta sorulur, sonradan değiştirilebilir (sadece sonraki sonuçlara uygulanır). Hesaplaşma en az transferle gösterilir.

## iPad'e kurulum (bir kerelik)
1. Bu klasörü bir GitHub reposuna push'la (`main` dalı).
2. Repo → Settings → Pages → Source: **GitHub Actions**. Workflow testleri koşar, build alır, yayınlar.
3. iPad'de Safari ile `https://<kullanici>.github.io/<repo>/` adresini aç → Paylaş → **Ana Ekrana Ekle**.
4. Ana ekrandaki ikondan aç (tam ekran). Bundan sonra internet gerekmez.
5. Önerilen: Ayarlar → Ekran ve Parlaklık → Otomatik Kilit → Asla; istersen Erişilebilirlik → Rehberli Erişim.

Not: veriler, uygulamanın açıldığı adrese bağlıdır. Safari'deki sekme ile ana ekran uygulaması aynı veriyi paylaşmayabilir; hep ana ekran ikonunu kullan.

## PC'de kullanım
Aynı adresi Chrome, Edge ya da Firefox'ta aç. Chrome/Edge'de adres çubuğundaki yükle simgesiyle ayrı pencere olarak kurulabilir. Birden çok sekme açıksa hepsi eşitlenir. iPad ile PC arasında otomatik eşitleme yok: "Dosyaya kaydet" / "Dosyadan yükle" ile taşınır. Gizli pencerede kullanma, kapanınca veri silinir.

## Veri güvenliği
- Her değişiklik anında IndexedDB + localStorage'a yazılır.
- Otomatik yedek: 10 saniyede bir ve uygulama arka plana geçerken, ayrı bir veritabanına (`ps-turnuva-yedek`). Yazılan yedek geri okunup doğrulanır; değişiklik yoksa tekrarlanmaz. Son 200 yedek tutulur.
- Açılışta ana kayıt, aynası ve son yedek içinden sağlam olanların en yenisi alınır; ana kayıt bozulur ya da silinirse yedekten kendiliğinden açılır.
- Üst bardaki "Yedek ✓ saat" düğmesi: yedek listesi, eski bir ana dönme, dosyaya kaydetme / dosyadan yükleme. Yedek alınamazsa düğme kırmızı olur.
- Otomatik yedekler iPad'in içindedir. Uygulama ya da site verisi silinirse onlar da gider; iPad dışına kopya için "Dosyaya kaydet".
- Sıfırdan başlama: Fikstür ekranında sağ altta "Sıfırdan başla" (geri alınabilir).
- Yeni sürüm internet varken kendiliğinden iner ve sayfa yenilenir.
- Silme: yedek listesinden tek yedek, ana ekrandan arşivdeki turnuva (geri alınabilir), Yedekler → "Verileri sil" ile her şey (yedekler dahil, geri alınamaz).
- Son 50 durum: "Geri al".
- `navigator.storage.persist()` istenir; verilmezse üst barda izni yeniden isteyen "Kalıcı kayıt izni ver" düğmesi çıkar.
- Ekran açık tutma (Wake Lock) desteklenen iPadOS sürümlerinde otomatik.

## iPad'de yedek testi
1. Ana ekran ikonundan aç, turnuva başlat, bir maçın sonucunu gir. 10 saniye içinde üstte "Yedek ✓ saat" çıkmalı ve saat 10 saniyede bir ilerlemeli.
2. Sonuç gir, hemen ana ekrana dön, uygulamayı yukarı kaydırıp kapat, tekrar aç: sonuç durmalı.
3. Bir maçı aç, "Kura çek"e bas, çıkan takımları not al, uygulamayı kapatıp aç: aynı takımlar gelmeli.
4. iPad'i 10+ dakika kilitle, aç: saat yeniden ilerlemeli, düğme kırmızı olmamalı.
5. "Yedek ✓" → eski bir satırda "Bu ana dön", sonra "Geri al": iki yön de çalışmalı.
6. "Dosyaya kaydet" → Dosyalar'a kaydet → "Dosyadan yükle" ile geri aç.

## Geliştirme
    npm install
    npm run dev          # http://localhost:5173
    npx vitest run       # 332 test: fikstür kuralları (300 seed), para, takım çekimi, yedek ve kurtarma
    npm run build

## Yapı
- `src/lib/fixture.ts` — eşleşme, oturma sırası, takım çekimi
- `src/lib/stats.ts` — puan, para, hesaplaşma
- `src/store/` — veri, kayıt, geri alma
- `src/screens/` — Home, Pool, Draw (kura), Fixture, MatchScreen (VS), Standings
- `src/data/fc27.ts` — FC 27 kulüpleri, lig lig, reytingleriyle
- `src/data/defaults.ts` — oyuncular ve başlangıçta açık takımlar
