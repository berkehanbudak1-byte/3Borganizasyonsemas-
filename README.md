# RegSpawn Dernek + AŞ — 3B Organizasyon Şeması

Kadro tablolarından üretilen etkileşimli gök haritası. Berkehan merkezdeki yıldızdır. Şefler ve koltuklar gezegen, botlar uydudur. Dernek ve AŞ iki ayrı halkadır. Hiyerarşi yörüngeyle anlatılır; ekranda ilişki çizgisi yoktur.

**Bu bir model:** Dernek ve AŞ henüz kurulmadı. Yasal organlar insandır; botlar operasyonel koltuktadır.

Sayfa sayaçları çalışma anında `data.json`'dan hesaplar. v3.2 kadrosu 49 bot (41 aktif, 8 pasif) ve 4 boş koltuktur. Pasif botlar soluktur. Boş koltuklar hayalet halkadır: Teftiş Kolu, QC botu, QR botu, AML Uyumluluk.

Gece Nöbeti, Operasyon ve Not ve İletişim için gezegen ikonu kodla çizilir (SVG). Başka düğümde ikon yoktur. Raster ikon dosyası yoktur.

## Dosyalar

| Dosya | Görevi |
|---|---|
| `index.html` | Sayfa kabuğu. Veriyi `data.json`'dan okur. |
| `galaxy.js` | three.js sahnesi: InstancedMesh gövdeler, tek bloom geçişi, yıldız alanı. |
| `icons.js` | Üç gezegen ikonunun ortak SVG kaynağı. |
| `data.json` | Kadro tablolarından türetilmiş düğümler ve metin. Çizilmeyen bağlantılar burada durabilir. |
| `structure.json` | Katman, hat ve takma adlar. |
| `build-data.js` | Kadro tabloları ile Hatlar arası raporlama tablosunu okur. |
| `check-data.js` | 49 / 41 / 8 / 4, kimlik yok, ikon kümesi, SRI. |
| `runtime_test.py` | Tarayıcıda sayaç, çizgi yok ve ikon testi. |
| `fonts/inter/` | Inter, SIL Open Font License. |
| `vendor/three/` | three.js r170, MIT. CDN yok. |

## Okuma

- Altın toz Dernek halkası, mavi toz AŞ halkasıdır.
- İç yörüngeler daha yukarıdaki savunma hattıdır. Berkehan merkezdedir.
- Soluk gövde pasif bottur. Kesik halka boş koltuktur.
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

![Genel görünüm](docs/ekran-genel.png)

![Düğüm paneli](docs/ekran-panel.png)
