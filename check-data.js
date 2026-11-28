#!/usr/bin/env node
// Statik kontrol: node check-data.js
// v3.3 kadro: 59 bot, 51 aktif, 8 pasif, boş koltuk yok.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const D = JSON.parse(fs.readFileSync("data.json", "utf8"));
let fail = 0;
const ok = (c, m) => { console.log((c ? "GEÇTİ  " : "KALDI  ") + m); if (!c) fail++; };

const sum = (k) => D.nodes.reduce((a, n) => a + ((n.botlar && n.botlar[k]) || 0), 0);
const T = { toplam: sum("toplam"), aktif: sum("aktif"), pasif: sum("pasif"), bos: D.nodes.filter((n) => n.tur === "bos-koltuk").length };
console.log("data.json toplamları:", JSON.stringify(T));
ok(T.toplam === T.aktif + T.pasif, "toplam = aktif + pasif");
ok(T.toplam === 59 && T.aktif === 51 && T.pasif === 8 && T.bos === 0, "v3.3 kadro 59 / 51 / 8 / 0");
ok(D.nodes.filter((n) => n.tur === "bot").every((n) => n.botlar && n.botlar.toplam === 1), "her bot düğümü tek bot sayılır");
ok(D.nodes.filter((n) => n.tur === "bos-koltuk").every((n) => !n.botlar), "boş koltuklar bot sayısına girmez");
ok(D.nodes.filter((n) => n.pasif).every((n) => n.botlar && n.botlar.pasif === 1), "pasif düğümler pasif sayılır");
const pasif = D.nodes.filter((n) => n.pasif).map((n) => n.ad).sort();
ok(JSON.stringify(pasif) === JSON.stringify(["Direkt", "Event Request Desk", "GTM Loop Closer", "Import Bot", "Office Ops Desk", "Pipeline Pulse", "dr eggbot", "tinkabot"]), "sekiz pasif bot");
const bos = D.nodes.filter((n) => n.tur === "bos-koltuk");
ok(bos.length === 0, "boş koltuk kalmadı");
const vps = ["1/6 Dernek Program Yardımcısı", "2/6 Denetim Destek Yardımcısı", "3/6 Üyelik ve Gönüllü Yardımcısı", "4/6 Mali Şeffaflık Yardımcısı", "5/6 Not ve İletişim", "6/6 Kalite Kolu Yardımcısı"];
ok(vps.every((ad) => D.nodes.some((n) => n.ad === ad && n.raporId === "rex" && n.tur === "bot")), "Rex'in altı başkan yardımcısı dolu");

const ids = new Set(D.nodes.map((n) => n.id));
ok(D.links.every((l) => ids.has(l.kaynak) && ids.has(l.hedef)), "tüm bağlantı uçları var olan düğümler");
ok(D.links.every((l) => l.tip === "dikey" || l.tip === "yatay"), "yalnızca iki bağlantı türü: dikey, yatay");
ok(!D.links.some((l) => l.inferred), "inferred kenar yok");
const yasak = new Set([
  "lingxi-s-engineer-bot|icerik-sefi",
  "icerik-sefi|gelir-fikirleri-kesif-masasi",
  "gelir-fikirleri-kesif-masasi|planlama",
  "regspawn-sefi|lingxi-s-engineer-bot",
  "newsmatrix|distro-bot-distribution-desk",
  "distro-bot-distribution-desk|regspawn-sefi",
  "hayvanicgudu-sefi|director",
  "hayvanicgudu-sefi|lumi",
  "e-posta|regspawn-sefi",
  "basvurular|regspawn-sefi",
  "lingxi-s-engineer-bot|kisisel",
]);
ok(!D.links.some((l) => yasak.has(l.kaynak + "|" + l.hedef)), "görev metninden çıkarılan 11 kenar yok");
ok(Array.isArray(D.hatlarArasi) && D.hatlarArasi.length === 9, "hatlar arası 9 metin kaydı, kenar değil");
const byId = Object.fromEntries(D.nodes.map((n) => [n.id, n]));
ok(byId["teftis-kolu"] && byId["teftis-kolu"].tur === "bot" && byId["teftis-kolu"].raporId === "berkehan" && byId["teftis-kolu"].lod === "3", "Teftiş Kolu aktif, 3. hat, Berkehan");
ok(byId["aml-uyumluluk"] && byId["aml-uyumluluk"].tur === "bot" && byId["aml-uyumluluk"].raporId === "kalite-otomasyon-sefi", "AML Uyumluluk aktif, eski üstü");
ok(byId["qc-botu"] && byId["qc-botu"].tur === "bot" && byId["qc-botu"].raporId === "lumi" && byId["qc-botu"].lod === "1", "QC Kontrolörü aktif, 1. hat, Lumi");
ok(byId["qr-botu"] && byId["qr-botu"].tur === "bot" && byId["qr-botu"].raporId === "lumi" && byId["qr-botu"].lod === "1", "QR aktif, 1. hat, Lumi");
ok(byId["gece-nobeti"] && byId["gece-nobeti"].raporId === "lumi" && byId["gece-nobeti"].layer === "as" && byId["gece-nobeti"].branch === "operasyon", "Gece Nöbeti AŞ operasyon, üstü Lumi");
ok(byId["operasyon"] && byId["operasyon"].raporId === "lumi" && byId["operasyon"].layer === "as" && byId["operasyon"].branch === "operasyon", "Operasyon AŞ operasyon, üstü Lumi");
ok(!D.links.some((l) => l.tip === "dikey" && l.kaynak === "rex" && l.hedef === "teftis-kolu"), "Teftiş için Rex hiyerarşi kenarı yok");
const hiy = D.nodes.filter((n) => n.raporId && byId[n.raporId]);
const yetki = D.links.filter((l) => l.tip === "dikey" && (l.iliskiler || []).some((i) => i.tur === "yetki"));
const hset = new Set(hiy.map((n) => n.raporId + "|" + n.id));
ok(hiy.length === yetki.length && hiy.length === 59, "hiyerarşi rapor hattı veriden (" + hiy.length + ")");
ok(yetki.every((l) => hset.has(l.kaynak + "|" + l.hedef)), "her yetki kenarı bir rapor hattı");
const yatay = D.links.filter((l) => l.tip === "yatay");
ok(yatay.length === 5 && yatay.every((l) => !hset.has(l.kaynak + "|" + l.hedef)), "yatay iletişim kenarları hiyerarşi değil (" + yatay.length + ")");
const denetim = D.links.filter((l) => (l.iliskiler || []).some((i) => i.tur === "denetim"));
const yalnizDenetim = denetim.filter((l) => !(l.iliskiler || []).some((i) => i.tur === "yetki"));
ok(denetim.length === 50 && yalnizDenetim.length > 0 && yalnizDenetim.every((l) => !hset.has(l.kaynak + "|" + l.hedef)), "yalnız denetim olan kenarlar rapor hattı değil (" + yalnizDenetim.length + ")");

const ikonlar = D.nodes.filter((n) => n.icon);
ok(ikonlar.length === 3, "tam üç düğümde ikon var");
ok(ikonlar.map((n) => n.icon).sort().join() === "gece-nobeti,not-ve-iletisim,operasyon", "ikonlar Gece Nöbeti, Operasyon, Not ve İletişim");
ok(D.nodes.filter((n) => !n.icon).length === D.nodes.length - 3, "diğer düğümlerde ikon yok");
ok(ikonlar.every((n) => n.icon === n.id && !/[./]/.test(n.icon)), "ikon alanı dosya yolu değil");

function walk(v, keys, strs) {
  if (typeof v === "string") strs.push(v);
  else if (Array.isArray(v)) v.forEach((x) => walk(x, keys, strs));
  else if (v && typeof v === "object") {
    for (const k of Object.keys(v)) {
      keys.push(k);
      walk(v[k], keys, strs);
    }
  }
}
const keys = [], strs = [];
walk(D, keys, strs);
const joined = strs.join("\n");
ok(!keys.some((k) => /^(kimlik|uuid|botId)$/i.test(k)), "kimlik / uuid alanı yok");
ok(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(joined), "UUID yok");
ok(!/(?<![#\w])(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8}\b/i.test(joined), "8 karakterlik kimlik yok");
ok(!new RegExp("ID-" + "SILINDI").test(joined), "silinmiş kimlik işareti yok");
ok(!/\d+\s*bot/i.test(joined), "metinde sabit bot sayısı yok");

const html = fs.readFileSync("index.html", "utf8");
const sabit = html.match(/>\s*(42|34)\s*<|"(42|34)"|\b(42|34)\s+bot\b|toplam\s*[:=]\s*[1-9]\d*/g);
ok(!sabit, "index.html içinde sabit yazılmış 42/34 ya da toplam sayısı yok" + (sabit ? " -> " + sabit.join(" | ") : ""));
ok(/integrity="sha384-[A-Za-z0-9+/=]+"/.test(html) && /crossorigin="anonymous"/.test(html), "yerel betikte SRI ve crossorigin var");
ok(!/unpkg|jsdelivr|cdn\./i.test(html), "CDN yok");
const tagBlob = (html.match(/<(?:script|link)\b[^>]*>[\s\S]*?<\/(?:script|link)>|<(?:script|link)\b[^>]*\/?>/gi) || []).join("\n");
ok(!/https:\/\//i.test(tagBlob), "importmap, script ve link içinde https yok");
ok(/src="galaxy\.js"/.test(html), "çizim yerel galaxy.js");
ok(!/\/workspace|file:\/\/|C:\\/.test(html), "index.html içinde mutlak yol yok");
ok(/fetch\("data\.json"/.test(fs.readFileSync("galaxy.js", "utf8")), "veri göreli yoldan (data.json) okunuyor");

const uiDosya = ["index.html", "galaxy.js", "cluster.js", "icons.js", "README.md"];
const ucD = "3" + "D";
const eski = "regspawn-org-" + "3d";
for (const f of uiDosya) {
  const t = fs.readFileSync(f, "utf8");
  ok(!t.includes(ucD), f + " içinde " + ucD + " yok");
  ok(!t.includes(eski), f + " içinde eski depo adı yok");
}

const sums = fs.readFileSync("vendor/three/SHA384SUMS", "utf8").trim().split("\n");
let sumFail = 0;
for (const line of sums) {
  const m = line.match(/^(\S+)\s+(.+)$/);
  if (!m) { sumFail++; continue; }
  const digest = crypto.createHash("sha384").update(fs.readFileSync(m[2])).digest("base64");
  if (digest !== m[1]) sumFail++;
}
ok(sumFail === 0 && sums.length > 5, "vendor sha384 doğrulandı (" + sums.length + " dosya)");
const gal = crypto.createHash("sha384").update(fs.readFileSync("galaxy.js")).digest("base64");
ok(html.includes("sha384-" + gal), "galaxy.js SRI dosyayla aynı");

function rasterWalk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    if (name === ".git" || name === "node_modules") continue;
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) rasterWalk(p, out);
    else if (/\.(webp|png|jpe?g|gif)$/i.test(name)) out.push(p.split(path.sep).join("/"));
  }
}
const rasters = [];
rasterWalk(".", rasters);
const izinliRaster = new Set(["docs/ekran-genel.png", "docs/ekran-panel.png"]);
const yasakRaster = rasters.filter((f) => !izinliRaster.has(f.replace(/^\.\//, "")));
ok(yasakRaster.length === 0, "depoda belgelenmiş iki ekran görüntüsü dışında raster yok" + (yasakRaster.length ? " -> " + yasakRaster.join(", ") : ""));
ok(!/webp|image\/png|\.png|\.jpe?g/i.test(fs.readFileSync("icons.js", "utf8")), "ikon üreteci raster istemiyor");

const galSrc = fs.readFileSync("galaxy.js", "utf8");
const kumeSrc = fs.readFileSync("cluster.js", "utf8");
ok(!/UnrealBloomPass|EffectComposer|composer\.render/.test(galSrc + kumeSrc), "bloom çoklu geçişi yok, tek çizim");
ok(/renderer\.render\(scene, camera\)/.test(galSrc), "sahne tek renderer.render ile çiziliyor");
const gm = galSrc.match(/var GLOW_MAX_PX = (\d+(?:\.\d+)?)/);
ok(gm && Number(gm[1]) <= 32 && Number(gm[1]) >= 6, "GLOW_MAX_PX sınırlı (" + (gm && gm[1]) + ")");
ok(/sizeAttenuation:\s*false/.test(galSrc), "parıltı ekran pikselinde sabit");
ok(/var gorunum = "kume"/.test(galSrc), "varsayılan görünüm küme");
ok(/var DPR_CAP = 2/.test(galSrc) && /Math\.min\(window\.devicePixelRatio \|\| 1, DPR_CAP\)/.test(galSrc), "piksel oranı tavanı 2");
ok(html.includes(">Fit<") && html.includes("Yeniden düzenle"), "Fit ve Yeniden düzenle düğmeleri");
ok(/id="gorKume"[\s\S]*aria-selected="true"/.test(html), "Küme görünümü seçili başlar");
["rol", "kume", "ustu", "alt", "durum"].forEach((a) => {
  ok(galSrc.includes('data-alan="' + a + '"'), "panel alanı " + a);
});
ok(/raporId/.test(kumeSrc) && /hierarchyPairs/.test(kumeSrc), "küme hiyerarşisi rapor hattından");
ok(!/tip === "yatay"|tur === "denetim"/.test(galSrc + kumeSrc), "çizim kodu yatay ve denetim kenarı kurmuyor");
ok(/hierPairs\.forEach/.test(galSrc), "kenar döngüsü hiyerarşi listesi");
const tm = galSrc.match(/var TRAIL_FADE = \[([^\]]+)\]/);
const fade = tm ? tm[1].split(",").map((s) => parseFloat(s)) : [];
ok(fade.length >= 4 && fade.every((n, i) => i === 0 || n < fade[i - 1]) && fade[fade.length - 1] <= 0.05, "gök yörünge izi sola doğru soluyor");

const dosyalar = ["index.html", "galaxy.js", "cluster.js", "icons.js", "data.json", "structure.json", "build-data.js", "check-data.js", "runtime_test.py", "README.md"].filter((f) => fs.existsSync(f));
const kalip = {
  "UUID": /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
  "8 karakterlik kimlik": /(?<![#\w])(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8}\b/i,
  "e-posta": /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}\b/,
  "telefon": /(\+90|\b0)\s?\(?[1-9]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b|\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3}[\s-]?\d{2,4}/,
  "11 haneli sayı (TC no)": /(?<!\d)\d{11}(?!\d)/,
  "silinmiş-kimlik işareti": new RegExp("ID-" + "SILINDI"),
  "sosyal hesap (@ad)": /(^|[\s"'(>])@(?!font-face\b|media\b|import\b|keyframes\b|supports\b)[A-Za-z0-9_]{3,}/,
  "şifre/anahtar/token": /(password|passwd|api[_-]?key|secret|token)\s*[:=]\s*\S+|sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}/i,
  "banka verisi": new RegExp("\\bI" + "NG\\b"),
  "IBAN": /\bTR\d{2}\s?\d{4}/,
};
for (const f of dosyalar) {
  const t = fs.readFileSync(f, "utf8");
  const bulunan = Object.entries(kalip).filter(([, re]) => re.test(t)).map(([k]) => k);
  ok(bulunan.length === 0, `kişisel veri taraması: ${f}` + (bulunan.length ? " -> " + bulunan.join(", ") : ""));
}
const yml = fs.readFileSync(".github/workflows/check.yml", "utf8");
const perm = yml.match(/^permissions:\n((?:[ \t].+\n)*)/m);
const permLines = perm ? perm[1].split("\n").map((s) => s.trim()).filter(Boolean) : [];
ok(permLines.length === 1 && permLines[0] === "contents: read", "iş akışı izni yalnız contents: read" + (permLines.length ? " -> " + permLines.join(", ") : ""));
ok(!/secrets\./.test(yml), "iş akışı sır kullanmıyor");
process.exit(fail ? 1 : 0);
