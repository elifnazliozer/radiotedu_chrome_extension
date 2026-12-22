# RadioTEDU — Chrome uzantısı

RadioTEDU canlı yayınlarını Chrome'un araç çubuğundan dinlemek için küçük bir uzantı.
Siteyi açık tutmaya gerek yok; popup kapansa ve sekme değişse de yayın çalmaya devam eder.

## Özellikler
- 9 canlı kanal: RadioTEDU, Classic, Jazz, Lo-Fi, Rock, Energize, AI English, AI Français, Main Character
- Çalan şarkı, sanatçı ve albüm kapağı (site API'sinden, ~10 sn'de bir yenilenir)
- Oynat/durdur ve ses ayarı
- Şu an yayındaki program, saati ve ilerleme çizgisi (sitenin yayın akışından)
- Çalan şarkıyı Spotify / Apple Music / Amazon'da açma bağlantıları
- Kanalları favorileme (favoriler listenin üstüne çıkar)
- Uyku zamanlayıcı (15 / 30 / 60 dk)
- En son Weekly TEDU gazetesine giden panel (`https://radiotedu.com/api/v1/newspapers`)
- Arayüz dili: Türkçe / İngilizce (`i18n.js`)
- Albüm kapağının bulanık arka planlı "şimdi çalıyor" kartı ve çalan kanalda hareketli ses çubukları
- Çalarken uzantı ikonunda kırmızı "ON" rozeti
- Yayın koparsa (internet kesintisi vb.) otomatik yeniden bağlanma
- Arayüz radiotedu.com'un tasarımıyla uyumlu (logo, Albert Sans fontu, renkler)
- Açık / koyu tema düğmesi (güneş-ay ikonu). `radiotedu-theme-toggle` eklentisindeki düğme, renkler (`#121213` / `#f4f4f3`) ve kayarak geçiş efekti kullanıldı. Seçim hatırlanır.

## Paketi üretmek
```
node build.mjs
```
`dist/chrome/` klasörünü ve Chrome Web Store'a yüklenecek `dist/radiotedu-chrome-v<sürüm>.zip` dosyasını üretir (Node 22+, bağımlılık yok).

## Kurulum (Chrome / Edge)
1. `chrome://extensions` adresini aç (Edge: `edge://extensions`).
2. Sağ üstten **Geliştirici modu**'nu aç.
3. **Paketlenmemiş öğe yükle**'ye tıkla ve bu klasörü seç (içinde `manifest.json` olan klasör).
   Zip geldiyse önce bir klasöre çıkar.
4. Yapboz simgesinden RadioTEDU'yu araç çubuğuna sabitle.

Güncelleme sonrası: `chrome://extensions` sayfasında uzantı kartındaki yenile düğmesine bas.

> Not: "Paketlenmemiş öğe" olarak yüklenen uzantılarda kartın üstünde turuncu bir geliştirici rozeti
> görünür ve Chrome bazen açılışta "geliştirici modundaki uzantıları kapat" uyarısı verebilir.
> Bunu kaldırmanın yolu uzantıyı Chrome Web Store'a yayınlamaktır (aşağıya bak).

## Dosyalar
| Dosya | Görevi |
|---|---|
| `manifest.json` | Uzantının kimliği ve izinleri (Manifest V3) |
| `popup.html/.css/.js` | Araç çubuğuna tıklayınca açılan arayüz (tema renkleri `popup.css` başındaki değişkenlerde) |
| `theme-init.js` | Kayıtlı koyu temayı ilk karede uygular (beyaz parlama olmasın diye `<head>`'de çalışır) |
| `player.js` | Sesi çalan kod: yayın, şarkı bilgisi, yeniden bağlanma, rozet |
| `offscreen.html` | `player.js`'i yükleyen gizli sayfa (service worker'da ses çalmaz) |
| `background.js` | Gizli sayfayı kurar, "ON" rozetini günceller |
| `build.mjs` | Mağaza paketini (zip) üretir |
| `stations.js` | Site API adresi + kanallar için yedek liste |
| `assets/` | Logo, Albert Sans fontu, kanal görselleri |
| `icons/` | Uzantı ikonları |

## İzinler ve gizlilik
- `offscreen`: sesi arka planda çalmak için.
- `radiotedu.com` ve `stream.radiotedu.com`: kanal listesi, şarkı bilgisi ve yayının kendisi için.
- Başka hiçbir siteye erişmez, sayfalara kod eklemez, kullanıcıdan veri toplamaz, analitik yoktur.

## Bağımlılıklar (site değişirse)
Uzantı sitenin şu uç noktalarına dayanır; bunlar değişirse güncellenmesi gerekir:
- `https://radiotedu.com/wp-json/radiotedu/v1/stations` (kanal listesi)
- `https://radiotedu.com/wp-json/radiotedu/v1/stations/{id}/live?player=1` (çalan şarkı; `?player=1` olmadan boş döner)
- `https://stream.radiotedu.com/{radio|classic|cazz|lofi|rock|energize|en|fr|maincharacter}` (yayınlar)

Liste API'den gelmezse `stations.js` içindeki yedek liste kullanılır. Yeni kanal eklenirse görseli
`assets/img/` içine koyup `popup.js` başındaki `ART` tablosuna eklemek gerekir.

## Chrome Web Store'a yayınlamak için
- Geliştirici hesabı gerekir (tek seferlik 5 USD kayıt ücreti).
- Mağaza görselleri (en az bir 1280x800 ekran görüntüsü, 440x280 küçük tanıtım görseli) ve bir gizlilik açıklaması istenir.
- Logo/görseller RadioTEDU'ya aittir; yayınlamadan önce RadioTEDU ekibinin onayı alınmalıdır.

> Firefox sürümü ayrı projedir: `radiotedu_firefox_extension`. İki proje artık birbirinden bağımsızdır; ortak bir düzeltme iki yerde ayrı yapılmalıdır.
