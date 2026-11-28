# RegSpawn Dernek + AŞ — 3B Organizasyon Şeması

Kadro tablolarından üretilen etkileşimli şema. Açılışta küme grafiği vardır: Berkehan merkezdedir, şef ve koltuk kümeleri çevresindedir, botlar onların çevresindedir. İnce çizgi yalnızca rapor hattıdır. Hatlar arası raporlama, denetim ve cc/bilgi kenarları çizilmez; metin ayrıntı panelindedir. Gök haritası ikinci görünümüdür; orada hiyerarşi yörüngeyle anlatılır ve ilişki çizgisi yoktur.

**Bu bir model:** Dernek ve AŞ henüz kurulmadı. Yasal organlar insandır; botlar operasyonel koltuktadır.

Sayfa sayaçları çalışma anında `data.json`'dan hesaplar. v3.3 kadrosu 59 bot (51 aktif, 8 pasif) ve boş koltuk yoktur. Pasif botlar soluktur. Teftiş Kolu, AML Uyumluluk, QC Kontrolörü ve QR, Quality Review aktif bottur.

Gece Nöbeti, Operasyon ve Not ve İletişim için gezegen ikonu kodla çizilir (SVG). Başka düğümde ikon yoktur. Raster ikon dosyası yoktur.

## Dosyalar

| Dosya | Görevi |
|---|---|
| `index.html` | Sayfa kabuğu. Veriyi `data.json`'dan okur. |
| `galaxy.js` | three.js sahnesi: küme grafiği ve gök haritası, tek çizim geçişi. |
| `cluster.js` | Küme yerleşimi. Yalnızca rapor hattı. |
| `icons.js` | Üç gezegen ikonunun ortak SVG kaynağı. |
| `data.json` | Kadro tablolarından türetilmiş düğümler ve metin. Çizilmeyen bağlantılar burada durabilir. |
| `structure.json` | Katman, hat ve takma adlar. |
| `build-data.js` | Kadro tabloları ile Hatlar arası raporlama tablosunu okur. |
| `check-data.js` | 59 / 51 / 8 / 0, kimlik yok, ikon kümesi, SRI. |
| `runtime_test.py` | Tarayıcıda sayaç, küme kenarı, panel, katlama ve ikon testi. |
| `fonts/inter/` | Inter, SIL Open Font License. |
| `vendor/three/` | three.js r170, MIT. CDN yok. |

## Okuma

- Küme görünümü açılıştadır. Fit kadrajı toplar, Yeniden düzenle yerleşimi döndürür. Küme katlanır ve açılır.
- Gök görünümünde altın toz Dernek halkası, mavi toz AŞ halkasıdır. Yörünge izi dışta solar.
- Şef ve koltuk gezegendir. Bot uydudur. Soluk gövde pasif bottur. Kesik çizgi, üstü sayfada tek tek yazılmamış rapor hattıdır.

## Emin olunmayan ilişkiler

Sayfa bu üstleri tek tek yazmaz. Çizimde kesik çizgidirler; yerleri v3.2'de kaldı.

- E-posta, Başvurular, Projects Manager, Office Ops Desk, dr eggbot ve Import Bot → Planlama.
- GTM Loop Closer, Pipeline Pulse ve Event Request Desk → Gelir Fikirleri Keşif Masası.
- Advertising and Performance Marketing Agent → Distro Bot. İçerik Şefi de mümkün görünür; sayfa ayırmaz.
- Direkt → Director. Sayfa yalnızca «kopya» der.
- Jarvis Asistan Geliştirme Atölyesi ve Soy Kütüğü Şefi → Jarvis/ARGUS Şefi. Osmanlı Arşivi Soy Araştırmacısı → Soy Kütüğü Şefi.
- NewsMatrix, Uyum ve AML Masası, Yaşam Maratonu Şefi ve tinkabot → Lingxi's Engineer Bot. Sayfa «üst: Lingxi» cümlesi kurmaz.
- Manşet Masası, Copy Humanizer, SEO & AEO Desk, Distro Bot, Director, Hayvaniçgüdü Şefi ve Diş Kliniği Şefi kendi şeflerinin altındadır; birebir üst cümlesi yoktur.

Gece Nöbeti ve Operasyon AŞ tarafında, Operasyon ve Ofis kolundadır ve Lumi'ye bağlıdır. Matris Planlama'yı bu kolun şefi diye adlandırır, ikisinin üstünü yazmaz. Kaynak bunu çıkarım saydığı için üst Planlama değil, Lumi'dir. Rex'e giden rapor hattı yoktur. Teftiş Kolu 3. hattadır ve doğrudan Berkehan'a bağlıdır. Rex'e giden kopya hiyerarşi kenarı değildir. QC Kontrolörü ve QR 1. hattadır, aktiftir ve Lumi'ye bağlıdır. AML Uyumluluk aktiftir ve Kalite ve Otomasyon Şefi'ne bağlıdır. Boş koltuk kalmamıştır.
- Parıltı ekranda sabit ve sınırlıdır; yakınlaşınca etiketin üstünü örtmez.
- Hatlar arası raporlama yalnızca ayrıntı panelinde metindir.
- Ekranın altında şu cümle durur: Hiçbir onay adımı atlanamaz; Validatör ve Berkehan onayı dahil.

## Yeniden üretme

Ham canvas metnini depoya koymayın. Kimlik sütunu okunmaz.

```bash
node build-data.js sema-temiz.txt structure.json data.json
node check-data.js
python3 runtime_test.py
```

## Yerelde açma

```bash
python3 -m http.server 8000
```

Ardından http://localhost:8000/

GitHub Pages kapalıdır. Validatör onayı, sonra birleştirme, sonra Pages. İleride açılırsa adres `https://berkehanbudak1-byte.github.io/regspawn-org-3b/` olur.

## Ekran görüntüleri

Küme görünümü:

![Küme görünümü](docs/ekran-genel.png)

![Düğüm paneli](docs/ekran-panel.png)
