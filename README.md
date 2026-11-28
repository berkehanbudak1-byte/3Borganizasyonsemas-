# RegSpawn Dernek + AŞ — 3B Organizasyon Şeması

Tek sayfalık, tarayıcıda açılan etkileşimli 3B diyagram. Döndürülür, yakınlaştırılır; bir düğüme tıklayınca rol, rapor hattı, savunma hattı numarası ve görev açıklaması panelde görünür.

**Bu bir model:** Dernek ve AŞ henüz kurulmadı. Yasal organlar insandır; botlar operasyonel koltuktadır.

## Dosyalar
| Dosya | Görevi |
|---|---|
| `index.html` | Yalnızca çizim kodu. Veri içermez; `data.json`'ı göreli yoldan okur. Sayaçlar (bot / aktif / pasif / boş koltuk) çalışma anında `data.json`'dan hesaplanır. |
| `data.json` | Şemanın tüm verisi (düğümler, bağlantılar, katmanlar, hatlar). `build-data.js` üretir. |
| `structure.json` | Elle bakılan yapı: katman/hat/kol yerleşimi, insan organlar, takma adlar, tablo dışı bağlantılar. |
| `build-data.js` | Kaynak şema metninden `data.json` üretir. |
| `check-data.js` | Statik kontrol: toplamlar, sabit sayı yok, SRI var, kişisel veri taraması. |
| `runtime_test.py` | Tarayıcı testi: sayfa toplamları gerçekten `data.json`'dan hesaplıyor mu (veri değiştirilerek kanıtlanır). |

## Okuma kılavuzu
- **Z ekseni ve renk:** turuncu = Dernek katmanı, mavi = AŞ katmanı, gri = AŞ ve Dernek dışı (kişisel kol, tek düğüm).
- **Dikey sıra = savunma hattı:** 5. hat (Berkehan ve insan organlar) en üstte, 1. hat (üreticiler, AML Risk) en altta. 2. hat AML Uyum (Doğrulama, QA), 3. hat Validatör, 4. hat Güvence kolu.
- **Dikey bağlantı (kalın, oklu, koyu pembe):** yalnızca denetim ve yetki. Dernek, AŞ'nin sahibi ve bağımsız denetçisidir.
- **Yatay bağlantı (kesik, açık mavi):** iş hatları arası iletişim.
- **Soluk düğüm:** pasif bot. **Kesikli halka:** boş koltuk (bot değildir, bot sayısına girmez).

## data.json'ı yeniden üretme (kaynak v4 vb. çıkınca)
Kaynak: şema canvas'ının metin dökümü. Kimlik sütunu okunmaz; çıktıya hiçbir kimlik girmez. Ham canvas metnini depoya koymayın; yalnızca temizlenmiş kopyayı yerelde tutun.

```bash
node build-data.js sema-temiz.txt structure.json data.json
node check-data.js 42,34,8          # beklenen toplamları verin; uyuşmazsa KALDI yazar
python3 runtime_test.py             # playwright gerekir
```
Kaynak tabloları (`yonetim`, `guvence`, `dernek`, `urun`, `buyume`, `gelir`, `operasyon`, `kisisel`, `lod`, `denetim`) okunur. Bot ya da koltuk eklemek/çıkarmak için yalnızca kaynak metni değiştirmek yeter; yeni kol, hat ya da elle bağlantı gerekiyorsa `structure.json` güncellenir. Betik, çözülemeyen satırları "UYARILAR" olarak yazar ve çıktıda kimlik/e-posta kalıbı bulursa dosyayı yazmaz.

## Yerelde açma
`data.json` `fetch` ile okunduğu için dosyayı çift tıklayarak değil, bir sunucuyla açın:
```bash
python3 -m http.server 8000   # ardından http://localhost:8000/
```
3B kütüphane (3d-force-graph 1.73.4) CDN'den, sabit sürüm ve SRI (sha384) ile yüklenir.

## Ekran görüntüleri

![Genel görünüm](docs/ekran-genel.png)

Genel görünüm. Sayaçlar çalışma anında `data.json`'dan hesaplanır: 42 bot, 34 aktif, 8 pasif, 7 boş koltuk.

![Düğüm paneli](docs/ekran-panel.png)

Bir düğüme (Validatör) tıklanınca rol, rapor hattı, savunma hattı ve görev paneli açılır.
