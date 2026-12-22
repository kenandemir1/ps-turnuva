# PS Turnuva

5 kişilik 2v2 FC turnuvası için iPad uygulaması (PWA). İnternetsiz çalışır, veriler iPad'de kalır.

## Kurallar (uygulamada sabit)
- Tur = 15 maç: 10 ikilinin her biri, karşısına çıkabilecek 3 ikiliyle birer kez.
- Herkes 12 oynar, 3 oturur. Oturma sırası kurayla belirlenir ve 3 blokta tekrarlanır → herkes 4 maç oynar, 1 maç dinlenir.
- Yeni tur, önceki turun son maçında oturan kişiyle başlamaz.
- Takımlar turun başında toptan çekilir; her maçta iki taraf havuzdan tamamen rastgele (aynı maçta aynı takım hariç). Reroll yok.
- Sonuç: sadece kazanan. Galibiyet 3 puan, bireysel puan durumu.
- Para: kazanan ikilinin her biri kaybeden taraftan "maç başı kişi başı" tutarı alır. Tutar başta sorulur, sonradan değiştirilebilir (sadece sonraki sonuçlara uygulanır). Hesaplaşma en az transferle gösterilir.

## iPad'e kurulum (bir kerelik)
1. Bu klasörü bir GitHub reposuna push'la (`main` dalı).
2. Repo → Settings → Pages → Source: **GitHub Actions**. Workflow testleri koşar, build alır, yayınlar.
3. iPad'de Safari ile `https://<kullanici>.github.io/<repo>/` adresini aç → Paylaş → **Ana Ekrana Ekle**.
4. Ana ekrandaki ikondan aç (tam ekran). Bundan sonra internet gerekmez.
5. Önerilen: Ayarlar → Ekran ve Parlaklık → Otomatik Kilit → Asla; istersen Erişilebilirlik → Rehberli Erişim.

Not: veriler, uygulamanın açıldığı adrese bağlıdır. Safari'deki sekme ile ana ekran uygulaması aynı veriyi paylaşmayabilir; hep ana ekran ikonunu kullan.

## Veri güvenliği
- Her değişiklik anında IndexedDB + localStorage'a yazılır; açılışta daha yeni olan alınır.
- Son 50 durum: "Geri al".
- Tur bitince "Yedekle" → Dosyalar/iCloud. "Yükle" ile geri gelir (yedek dosyası doğrulanır).
- `navigator.storage.persist()` istenir; verilmezse üst barda "Sık yedek al" uyarısı çıkar.
- Ekran açık tutma (Wake Lock) desteklenen iPadOS sürümlerinde otomatik.

## Geliştirme
    npm install
    npm run dev          # http://localhost:5173
    npx vitest run       # 309 test: fikstür kuralları (300 seed), para dengesi, kayıt
    npm run build

## Yapı
- `src/lib/fixture.ts` — eşleşme, oturma sırası, takım çekimi
- `src/lib/stats.ts` — puan, para, hesaplaşma
- `src/store/` — veri, kayıt, geri alma
- `src/screens/` — Home, Pool, Draw (kura), Fixture, MatchScreen (VS), Standings
- `src/data/defaults.ts` — oyuncular ve FC 27 takım havuzu
