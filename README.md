# RegSpawn Dernek + AŞ — 3B Organizasyon Şeması

Kadro tablolarından üretilen etkileşimli şema. Açılışta küme grafiği vardır: Berkehan merkezdedir, şef ve koltuk kümeleri çevresindedir, botlar onların çevresindedir. İnce çizgi yalnızca rapor hattıdır. Hatlar arası raporlama, denetim ve cc/bilgi kenarları çizilmez; metin ayrıntı panelindedir. Gök haritası ikinci görünümüdür; orada hiyerarşi yörüngeyle anlatılır ve ilişki çizgisi yoktur.

**Bu bir model:** Dernek ve AŞ henüz kurulmadı. Yasal organlar insandır; botlar operasyonel koltuktadır.

Sayfa sayaçları çalışma anında `data.json`'dan hesaplar. v3.3 kadrosu 55 bot (47 aktif, 8 pasif) ve 4 boş koltuktur. Pasif botlar soluktur. Boş koltuklar hayalet halkadır: Teftiş Kolu, QC Kontrolörü, QR, Quality Review, AML Uyumluluk.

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
| `check-data.js` | 55 / 47 / 8 / 4, kimlik yok, ikon kümesi, SRI. |
| `runtime_test.py` | Tarayıcıda sayaç, küme kenarı, panel, katlama ve ikon testi. |
| `fonts/inter/` | Inter, SIL Open Font License. |
| `vendor/three/` | three.js r170, MIT. CDN yok. |

## Okuma

- Küme görünümü açılıştadır. Fit kadrajı toplar, Yeniden düzenle yerleşimi döndürür. Küme katlanır ve açılır.
- Gök görünümünde altın toz Dernek halkası, mavi toz AŞ halkasıdır. Yörünge izi dışta solar.
- Şef ve koltuk gezegendir. Bot uydudur. Soluk gövde pasif bottur. Kesik halka boş koltuktur.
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
