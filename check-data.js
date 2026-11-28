#!/usr/bin/env node
// Statik kontrol: node check-data.js [beklenen_toplam,aktif,pasif]   (ör. 42,34,8)
// 1) data.json'dan bot toplamları hesaplanır (sayfa da aynısını çalışma anında yapar)
// 2) index.html içinde sabit yazılmış sayı olmadığı doğrulanır
// 3) Teslim edilen tüm dosyalarda kişisel veri / kimlik taraması yapılır
const fs = require("fs");
const D = JSON.parse(fs.readFileSync("data.json", "utf8"));
let fail = 0;
const ok = (c, m) => { console.log((c ? "GEÇTİ  " : "KALDI  ") + m); if (!c) fail++; };

const sum = (k) => D.nodes.reduce((a, n) => a + ((n.botlar && n.botlar[k]) || 0), 0);
const T = { toplam: sum("toplam"), aktif: sum("aktif"), pasif: sum("pasif"), bos: D.nodes.filter((n) => n.tur === "bos-koltuk").length };
console.log("data.json toplamları:", JSON.stringify(T));
ok(T.toplam === T.aktif + T.pasif, "toplam = aktif + pasif");
ok(D.nodes.filter((n) => n.tur === "bot").every((n) => n.botlar && n.botlar.toplam === 1), "her bot düğümü tek bot sayılır");
ok(D.nodes.filter((n) => n.tur === "bos-koltuk").every((n) => !n.botlar), "boş koltuklar bot sayısına girmez");
ok(D.nodes.filter((n) => n.pasif).every((n) => n.botlar && n.botlar.pasif === 1), "pasif düğümler pasif sayılır");
const beklenen = process.argv[2];
if (beklenen) {
  const [a, b, c] = beklenen.split(",").map(Number);
  ok(T.toplam === a && T.aktif === b && T.pasif === c, `beklenen ${beklenen} ile eşleşiyor`);
}
const ids = new Set(D.nodes.map((n) => n.id));
ok(D.links.every((l) => ids.has(l.kaynak) && ids.has(l.hedef)), "tüm bağlantı uçları var olan düğümler");
ok(D.links.every((l) => l.tip === "dikey" || l.tip === "yatay"), "yalnızca iki bağlantı türü: dikey, yatay");

const html = fs.readFileSync("index.html", "utf8");
const sabit = html.match(/>\s*(42|34)\s*<|"(42|34)"|\b(42|34)\s+bot\b|toplam\s*[:=]\s*[1-9]\d*/g);
ok(!sabit, "index.html içinde sabit yazılmış 42/34 ya da toplam sayısı yok" + (sabit ? " -> " + sabit.join(" | ") : ""));
ok(/integrity="sha384-[A-Za-z0-9+/=]+"/.test(html) && /crossorigin="anonymous"/.test(html), "CDN betiğinde SRI ve crossorigin var");
ok(!/\/workspace|file:\/\/|C:\\/.test(html), "index.html içinde mutlak yol yok");
ok(/fetch\("data\.json"/.test(html), "veri göreli yoldan (data.json) okunuyor");

// kişisel veri taraması
const dosyalar = ["index.html", "data.json", "structure.json", "build-data.js", "check-data.js", "runtime_test.py", "README.md"].filter((f) => fs.existsSync(f));
const kalip = {
  "UUID": /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
  "8 karakterlik kimlik": /(?<![#\w])(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8}\b/i,
  "e-posta": /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}\b/,
  "telefon": /(\+90|\b0)\s?\(?[1-9]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b|\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3}[\s-]?\d{2,4}/,
  "11 haneli sayı (TC no)": /(?<!\d)\d{11}(?!\d)/,
  "silinmiş-kimlik işareti": new RegExp("ID-" + "SILINDI"),
  "sosyal hesap (@ad)": /(^|[\s"'(>])@[A-Za-z0-9_]{3,}/,
  "şifre/anahtar/token": /(password|passwd|api[_-]?key|secret|token)\s*[:=]\s*\S+|sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}/i,
  "banka verisi": new RegExp("\\bI" + "NG\\b"),
  "IBAN": /\bTR\d{2}\s?\d{4}/,
};
for (const f of dosyalar) {
  const t = fs.readFileSync(f, "utf8");
  const bulunan = Object.entries(kalip).filter(([, re]) => re.test(t)).map(([k]) => k);
  ok(bulunan.length === 0, `kişisel veri taraması: ${f}` + (bulunan.length ? " -> " + bulunan.join(", ") : ""));
}
process.exit(fail ? 1 : 0);
