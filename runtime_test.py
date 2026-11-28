#!/usr/bin/env python3
"""Çalışma anı testi. playwright + chromium gerekir; klasörü kendisi sunar.
Sayaçlar data.json'dan gelir. Kümede kenar sayısı hiyerarşiye eşittir.
Hatlar arası kenar çizilmez. Üç kod ikonu yerinde, diğerlerinde yok."""
import asyncio, copy, functools, http.server, json, os, sys, threading
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))

def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    h.log_message = lambda *a, **k: None
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s

def hesapla(D):
    t = dict(toplam=0, aktif=0, pasif=0, bos=0)
    for n in D["nodes"]:
        b = n.get("botlar")
        if b:
            t["toplam"] += b["toplam"]
            t["aktif"] += b["aktif"]
            t["pasif"] += b["pasif"]
        if n["tur"] == "bos-koltuk":
            t["bos"] += 1
    return t

async def oku(pg):
    return await pg.evaluate("""()=>Object.fromEntries([...document.querySelectorAll('#sayac [data-sayac]')].map(d=>[d.dataset.sayac, +d.querySelector('b').textContent]))""")

async def main():
    srv = serve()
    base = f"http://127.0.0.1:{srv.server_address[1]}/index.html"
    D = json.load(open(os.path.join(ROOT, "data.json")))
    fail = 0
    def ok(c, m):
        nonlocal fail
        print(("GEÇTİ  " if c else "KALDI  ") + m)
        fail += (not c)
    uc = "3" + "D"
    eski = "regspawn-org-" + "3d"
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-precise-memory-info"])
        pg = await b.new_page(viewport={"width": 1400, "height": 800})
        logs = []
        pg.on("console", lambda m: logs.append((m.type, m.text)) if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: logs.append(("pageerror", str(e))))
        pg.on("requestfailed", lambda r: logs.append(("requestfailed", r.url)))
        await pg.goto(base)
        await pg.wait_for_selector("body[data-hazir='1']", timeout=30000)
        got, exp = await oku(pg), hesapla(D)
        ok(got == exp, f"gerçek data.json: ekran {got} == hesaplanan {exp}")
        ok(logs == [], f"konsol hatası/uyarısı yok {logs}")
        body = await pg.inner_text("body")
        ok(uc not in body, "ekran metninde " + uc + " yok")
        ok(eski not in body, "ekran metninde eski depo adı yok")
        ok("Hiçbir onay adımı atlanamaz; Validatör ve Berkehan onayı dahil." in body, "onay cümlesi görünür")
        ok(await pg.inner_text("#baslik") == "RegSpawn Dernek + AŞ", "başlık RegSpawn Dernek + AŞ")
        ok(await pg.inner_text("#altbaslik") == "3B organizasyon şeması · v3.3 kadro", "alt başlık v3.3 kadro")
        titles = await pg.evaluate("""() => {
          function count(phrase) {
            let n = 0;
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let node;
            while ((node = walker.nextNode())) {
              let hidden = false;
              for (let p = node.parentElement; p && p !== document.documentElement; p = p.parentElement) {
                if (p.hidden) { hidden = true; break; }
                const s = getComputedStyle(p);
                if (s.display === 'none' || s.visibility === 'hidden') { hidden = true; break; }
              }
              if (hidden) continue;
              const t = node.textContent || '';
              if (t.includes(phrase)) n += t.split(phrase).length - 1;
            }
            return n;
          }
          return {
            h1: count('RegSpawn Dernek + AŞ'),
            alt: count('3B organizasyon şeması · v3.3 kadro')
          };
        }""")
        ok(titles["h1"] == 1 and titles["alt"] == 1, f"başlık ve alt başlık birer kez görünür {titles}")
        by = {n["id"]: n for n in D["nodes"]}
        expected = sorted(f"{n['raporId']}|{n['id']}" for n in D["nodes"] if n.get("raporId") in by)
        yasak = [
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
        ]
        info = await pg.evaluate("""() => ({
          view: window.__org.view,
          lines: window.__org.relationshipLines,
          edges: window.__org.edgesDrawn,
          cross: window.__org.crossLineEdges,
          hier: window.__org.hierarchyEdges,
          pairs: window.__org.drawnPairs.slice().sort(),
          svg: document.querySelectorAll('svg line').length,
          icons: [...document.querySelectorAll('.ikon')].map(e => e.dataset.icon).sort(),
          stars: window.__org.starCount,
          passes: window.__org.renderPasses,
          dpr: window.__org.pixelRatio,
          cap: window.__org.dprCap
        })""")
        ok(info["view"] == "kume", f"varsayılan görünüm küme {info['view']}")
        buf = await pg.evaluate("() => window.__org.bufferSegments()")
        expset = set(expected)
        norm = []
        for pair in buf:
            left, right = pair.split("|", 1)
            key, rev = f"{left}|{right}", f"{right}|{left}"
            norm.append(key if key in expset else rev)
        stray = [p for p in norm if p not in expset]
        ok(len(buf) == len(expected) and sorted(norm) == expected,
           f"çizilen kenar tamponu hiyerarşi {len(buf)} / {len(expected)} {stray[:4]}")
        ok(info["cross"] == 0 and info["lines"] == 0 and info["svg"] == 0, f"hatlar arası kenar yok {info['cross']} svg {info['svg']}")
        ok(not any(y in info["pairs"] for y in yasak), "11 görev-metni kenarı çizilmedi")
        ok("dogrulama|icerik-sefi" not in info["pairs"] and "kalite-otomasyon-sefi|dogrulama" in info["pairs"], "denetim çizgisi yok, rapor hattı var")
        ok("rex|gece-nobeti" not in info["pairs"] and "lumi|gece-nobeti" in info["pairs"] and "rex|teftis-kolu" not in info["pairs"], "Gece Nöbeti Lumi'ye bağlı, Teftiş Rex çizgisi yok")
        ok(info["icons"] == ["gece-nobeti", "not-ve-iletisim", "operasyon"], f"üç ikon {info['icons']}")
        ok(info["stars"] <= 3000, f"yıldız alanı sınırda {info['stars']}")
        ok(info["passes"] == 1 and info["dpr"] <= info["cap"] == 2, f"tek geçiş, dpr tavanı {info}")
        await pg.evaluate("() => window.__org.sec('gece-nobeti')")
        await pg.wait_for_selector("#panel.acik .panel-ikon svg")
        ok(await pg.evaluate("() => document.querySelector('#panel .panel-ikon').dataset.icon === 'gece-nobeti'"), "Gece Nöbeti paneli ikonlu")
        await pg.evaluate("() => window.__org.sec('lumi')")
        await pg.wait_for_selector("#panel.acik [data-alan='durum']")
        fields = await pg.evaluate("""() => Object.fromEntries([...document.querySelectorAll('#panel [data-alan]')].map(e => [e.dataset.alan, (e.innerText || '').trim()]))""")
        ok(fields.get("rol") == "GM (operasyonel)", f"rol dolu {fields.get('rol')}")
        ok(fields.get("kume") == "Lumi", f"küme dolu {fields.get('kume')}")
        ok(fields.get("ustu") == "Berkehan", f"üstü dolu {fields.get('ustu')}")
        ok("İçerik Şefi" in (fields.get("alt") or "") and "Planlama" in (fields.get("alt") or ""), f"altındakiler dolu {fields.get('alt')}")
        ok(fields.get("durum") == "Aktif", f"durum dolu {fields.get('durum')}")
        ok(await pg.evaluate("() => !document.querySelector('#panel .panel-ikon')"), "ikonu olmayan düğümde ikon yok")
        ok(await pg.evaluate("() => [...document.querySelectorAll('#panel dt')].some(d => d.textContent === 'Hatlar arası raporlama')"), "hatlar arası panelde metin")
        lumi_n = sum(1 for n in D["nodes"] if n.get("raporId") == "lumi")
        before_e = info["edges"]
        await pg.click("#panel .katla")
        mid = await pg.evaluate("""() => ({
          e: window.__org.edgesDrawn,
          h: window.__org.hiddenCount(),
          k: window.__org.visibleChildCount('lumi'),
          cross: window.__org.crossLineEdges,
          btn: document.querySelector('#panel .katla').textContent
        })""")
        ok(mid["h"] > 10 and mid["k"] == 0 and mid["e"] < before_e and mid["e"] > 0 and mid["cross"] == 0 and mid["btn"] == "Kümeyi aç",
           f"küme katlandı {mid}")
        await pg.click("#panel .katla")
        opened = await pg.evaluate("""() => ({
          e: window.__org.edgesDrawn,
          h: window.__org.hiddenCount(),
          k: window.__org.visibleChildCount('lumi'),
          btn: document.querySelector('#panel .katla').textContent
        })""")
        ok(opened["e"] == before_e and opened["h"] == 0 and opened["k"] == lumi_n and opened["btn"] == "Kümeyi katla",
           f"küme açıldı {opened}")
        far = await pg.evaluate("() => window.__org.glowScreenRadius()")
        await pg.evaluate("() => window.__org.zoomOnto('berkehan', 2.2)")
        await pg.wait_for_timeout(80)
        near = await pg.evaluate("() => window.__org.glowScreenRadius()")
        ok(4 <= near <= 16 and abs(near - far) < 0.6, f"yakın parıltı sınırlı ve sabit uzak {far:.2f} yakın {near:.2f}")
        await pg.evaluate("() => window.__org.sec('tinkabot')")
        await pg.wait_for_selector("#panel [data-alan='durum']")
        ok(await pg.inner_text("#panel [data-alan='durum']") == "Pasif", "pasif durum")
        await pg.evaluate("() => window.__org.sec('qc-botu')")
        await pg.wait_for_selector("#panel [data-alan='durum']")
        ok((await pg.inner_text("#panel [data-alan='durum']")).strip() == "Aktif", "QC Kontrolörü aktif")
        await pg.evaluate("() => window.__org.setView('gok')")
        gok = await pg.evaluate("""() => ({
          view: window.__org.view,
          edges: window.__org.edgesDrawn,
          cross: window.__org.crossLineEdges,
          lines: window.__org.relationshipLines,
          orbit: window.__org.orbitOpacity,
          trail: window.__org.trailFade
        })""")
        ok(gok["view"] == "gok" and gok["edges"] == 0 and gok["cross"] == 0 and gok["lines"] == 0, f"gökte ilişki çizgisi yok {gok}")
        ok(gok["orbit"] and max(gok["orbit"]) <= 0.08 and min(gok["orbit"]) < max(gok["orbit"]), f"yörünge izi soluk {gok['orbit']}")
        trail = gok["trail"]
        ok(trail == sorted(trail, reverse=True) and trail[-1] <= 0.05 and trail[0] > trail[-1], f"iz solması {trail}")
        perf_pg = await b.new_page(viewport={"width": 1920, "height": 1080})
        await perf_pg.goto(base)
        await perf_pg.wait_for_selector("body[data-hazir='1']", timeout=30000)
        await perf_pg.click("#fitBtn")
        await perf_pg.wait_for_timeout(500)
        overlap = await perf_pg.evaluate("""() => {
          const els = [...document.querySelectorAll('.et')].filter(e => e.style.display !== 'none' && e.getClientRects().length);
          const boxes = els.map(e => {
            const r = e.getBoundingClientRect();
            return {t: e.textContent, x: r.left, y: r.top, r: r.right, b: r.bottom};
          });
          const bad = [];
          for (let i = 0; i < boxes.length; i++) {
            for (let j = i + 1; j < boxes.length; j++) {
              const a = boxes[i], c = boxes[j];
              if (a.x < c.r && a.r > c.x && a.y < c.b && a.b > c.y) bad.push(a.t + " | " + c.t);
            }
          }
          return {n: boxes.length, bad: bad};
        }""")
        ok(overlap["n"] >= 12 and overlap["bad"] == [], f"1920 Fit etiketleri çakışmıyor n={overlap['n']} {overlap['bad'][:6]}")
        def label_gap(a):
            px, py = a["x"], a["y"]
            dx = 0 if a["left"] <= px <= a["right"] else (a["left"] - px if px < a["left"] else px - a["right"])
            dy = 0 if a["top"] <= py <= a["bottom"] else (a["top"] - py if py < a["top"] else py - a["bottom"])
            return (dx * dx + dy * dy) ** 0.5
        def far_labels(anchors):
            return [f"{a['id']} {label_gap(a):.0f}px" for a in anchors if label_gap(a) > 24]
        def clipped_labels(anchors, w, h):
            return [a["text"] for a in anchors if a["left"] < -1 or a["top"] < -1 or a["right"] > w + 1 or a["bottom"] > h + 1]
        anchors = await perf_pg.evaluate("() => window.__org.labelAnchors()")
        ok(far_labels(anchors) == [], f"1920 etiket düğümüne 24 px içinde {far_labels(anchors)[:6]}")
        ok(clipped_labels(anchors, 1920, 1080) == [], f"1920 etiket ekran kenarında kesilmez {clipped_labels(anchors, 1920, 1080)[:4]}")
        center = await perf_pg.evaluate("""() => {
          const frame = window.__org.visibleFrame();
          const discs = window.__org.nodeDiscs();
          let minX = 1e9, maxX = -1e9;
          discs.forEach(d => { minX = Math.min(minX, d.x); maxX = Math.max(maxX, d.x); });
          const left = minX - frame.left, right = frame.right - maxX;
          return {left, right, width: frame.width, diff: Math.abs(left - right) / frame.width};
        }""")
        ok(center["diff"] < 0.10, f"1920 Fit yatay boşluklar dengeli {center['diff']:.3f} sol {center['left']:.0f} sağ {center['right']:.0f}")
        discs1920 = await perf_pg.evaluate("() => window.__org.nodeDiscs()")
        def disc_hits(discs):
            hits = []
            for i in range(len(discs)):
                a = discs[i]
                for j in range(i + 1, len(discs)):
                    c = discs[j]
                    dx, dy = a["x"] - c["x"], a["y"] - c["y"]
                    if (dx * dx + dy * dy) ** 0.5 + 0.25 < a["r"] + c["r"]:
                        hits.append(a["id"] + " | " + c["id"])
            return hits
        hit1920 = disc_hits(discs1920)
        ok(hit1920 == [], f"1920 Fit düğüm diskleri kesişmiyor {hit1920[:6]}")
        perf = await perf_pg.evaluate("""() => new Promise(res => {
          const t0 = performance.now();
          let frames = 0;
          function loop(now) {
            frames++;
            if (now - t0 >= 2000) {
              const mem = performance.memory || null;
              res({
                fps: frames / ((performance.now() - t0) / 1000),
                used: mem && mem.usedJSHeapSize,
                total: mem && mem.totalJSHeapSize
              });
            } else requestAnimationFrame(loop);
          }
          requestAnimationFrame(loop);
        })""")
        print(f"PERF 1920 fps={perf['fps']:.1f} heap={perf['used']} total={perf['total']}")
        ok(perf["fps"] >= 2, f"kare hızı yazılım tuvalinde ölçülür {perf['fps']:.1f}")
        await perf_pg.evaluate("() => window.__org.sec('berkehan')")
        await perf_pg.wait_for_timeout(1100)
        focused = await perf_pg.evaluate("""() => {
          const frame = window.__org.visibleFrame();
          return window.__org.nodeDiscs().filter(d => d.x >= frame.left && d.x <= frame.right && d.y >= frame.top && d.y <= frame.bottom).map(d => d.id);
        }""")
        ok(len(focused) >= 4, f"Berkehan odağında en az 4 düğüm {len(focused)} {focused[:8]}")
        await perf_pg.evaluate("() => window.__org.zoomOnto('rex', 4)")
        await perf_pg.wait_for_timeout(250)
        tight = await perf_pg.evaluate("""() => window.__org.nodeDiscs().filter(d => d.x >= 0 && d.x <= window.innerWidth && d.y >= 0 && d.y <= window.innerHeight).length""")
        await perf_pg.click("#fitBtn")
        await perf_pg.wait_for_timeout(500)
        wide = await perf_pg.evaluate("""() => window.__org.nodeDiscs().filter(d => d.x >= 0 && d.x <= window.innerWidth && d.y >= 0 && d.y <= window.innerHeight).length""")
        ok(wide >= 30 and wide >= tight + 8, f"Fit kadrajı toplar {tight} -> {wide}")
        before_pos = await perf_pg.evaluate("() => window.__org.nodePositions()")
        await perf_pg.click("#yerBtn")
        await perf_pg.wait_for_timeout(1000)
        after_pos = await perf_pg.evaluate("() => window.__org.nodePositions()")
        moved = 0
        for nid, p in before_pos.items():
            q = after_pos[nid]
            if ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2) ** 0.5 > 0.5:
                moved += 1
        ok(moved >= 10, f"Yeniden düzenle düğümleri taşır {moved}")
        ok(perf["used"] is None or perf["used"] < 200_000_000, f"yığın 8 GB makineye uygun {perf['used']}")
        await perf_pg.close()
        mob = await b.new_page(viewport={"width": 390, "height": 844})
        await mob.goto(base)
        await mob.wait_for_selector("body[data-hazir='1']", timeout=30000)
        mok = await mob.evaluate("""() => ({
          mobil: document.body.classList.contains('mobil'),
          view: window.__org.view,
          edges: window.__org.edgesDrawn,
          cross: window.__org.crossLineEdges
        })""")
        ok(mok["mobil"] and mok["view"] == "kume" and mok["edges"] == len(expected) and mok["cross"] == 0, f"390 küme {mok}")
        await mob.click("#fitBtn")
        await mob.wait_for_timeout(400)
        cover = await mob.evaluate("""() => {
          const frame = window.__org.visibleFrame();
          const discs = window.__org.nodeDiscs();
          let minX = 1e9, maxX = -1e9;
          discs.forEach(d => { minX = Math.min(minX, d.x); maxX = Math.max(maxX, d.x); });
          return {ratio: (maxX - minX) / frame.width, discs};
        }""")
        ok(cover["ratio"] >= 0.70, f"390 Fit düğüm kutusu görünür genişliğin en az %70'i {cover['ratio']:.3f}")
        anchors390 = await mob.evaluate("() => window.__org.labelAnchors()")
        ok(far_labels(anchors390) == [], f"390 etiket düğümüne 24 px içinde {far_labels(anchors390)[:6]}")
        ok(clipped_labels(anchors390, 390, 844) == [], f"390 etiket ekran kenarında kesilmez {clipped_labels(anchors390, 390, 844)[:4]}")
        hit390 = disc_hits(cover["discs"])
        ok(hit390 == [], f"390 Fit düğüm diskleri kesişmiyor {hit390[:6]}")
        tiny = await mob.evaluate("""() => [...document.querySelectorAll('.et')].filter(e => e.style.display !== 'none' && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 12).map(e => e.textContent)""")
        ok(tiny == [], f"görünür etiket 12 px'den kısa değil {tiny[:4]}")
        chief_h = await mob.evaluate("""() => {
          const e = [...document.querySelectorAll('.et')].find(el => el.textContent === 'Lumi' && el.style.display !== 'none');
          return e ? e.getBoundingClientRect().height : 0;
        }""")
        ok(chief_h >= 14, f"çok çocuklu şef etiketi okunur {chief_h:.1f}")
        await mob.click("#lejToggle")
        await mob.wait_for_timeout(200)
        legend = await mob.evaluate("""() => document.getElementById('hud').getBoundingClientRect().height / window.innerHeight""")
        ok(legend <= 0.48, f"390 gösterge açıkken alt panel yüksekliği {legend:.3f}")
        await mob.evaluate("() => window.__org.sec('lumi')")
        await mob.wait_for_timeout(450)
        dock = await mob.evaluate("""() => {
          const p = document.getElementById('panel').getBoundingClientRect();
          const h = document.getElementById('hud').getBoundingClientRect();
          const vh = window.innerHeight;
          const els = [document.getElementById('hud'), document.getElementById('panel')];
          const x = Math.floor(window.innerWidth / 2);
          let free = 0;
          for (let y = 0; y < vh; y++) {
            let blocked = false;
            for (const el of els) {
              if (el.id === 'panel' && !el.classList.contains('acik')) continue;
              const r = el.getBoundingClientRect();
              if (r.width < 2 || r.height < 2) continue;
              if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { blocked = true; break; }
            }
            if (!blocked) free++;
          }
          return {panel: p.height / vh, gap: h.top - p.bottom, free, ratio: free / vh, hudH: h.height};
        }""")
        ok(dock["panel"] <= 0.48 and dock["gap"] >= 40, f"390 seçimde panel tavanı ve harita payı {dock}")
        ok(dock["ratio"] >= 0.40, f"390 seçimde harita yüksekliği görünür alanın en az %40'ı {dock['ratio']:.3f}")
        ok(dock["hudH"] <= 60, f"390 seçimde alt kart en çok 60 px {dock['hudH']:.0f}")
        await mob.close()
        zoom_pg = await b.new_page(viewport={"width": 1920, "height": 1080})
        await zoom_pg.goto(base)
        await zoom_pg.wait_for_selector("body[data-hazir='1']", timeout=30000)
        await zoom_pg.evaluate("() => window.__org.zoomOnto('berkehan', 2.2)")
        await zoom_pg.wait_for_timeout(250)
        close = await zoom_pg.evaluate("""() => {
          const discs = window.__org.nodeDiscs();
          const hud = document.getElementById('hud').getBoundingClientRect();
          const labels = [...document.querySelectorAll('.et')].filter(e => e.style.display !== 'none').filter(e => {
            const r = e.getBoundingClientRect();
            return r.width > 1 && r.left < hud.right && r.right > hud.left && r.top < hud.bottom && r.bottom > hud.top;
          }).map(e => e.textContent);
          return {maxR: Math.max(...discs.map(d => d.r)), labels, cap: window.__org.nodeRMax};
        }""")
        ok(close["maxR"] <= close["cap"] and close["cap"] == 48, f"yakın düğüm yarıçapı tavanı {close['maxR']:.1f}")
        ok(close["labels"] == [], f"yakın etiketler sol paneli örtmez {close['labels'][:4]}")
        zoom_anchors = await zoom_pg.evaluate("() => window.__org.labelAnchors()")
        ok(clipped_labels(zoom_anchors, 1920, 1080) == [], f"yakın etiket ekran kenarında kesilmez {clipped_labels(zoom_anchors, 1920, 1080)[:4]}")
        ok(far_labels(zoom_anchors) == [], f"yakın etiket düğümüne 24 px içinde {far_labels(zoom_anchors)[:4]}")
        await zoom_pg.close()
        await pg.close()

        D2 = copy.deepcopy(D)
        D2["nodes"].append(dict(id="test-pasif", ad="Test Pasif", layer="as", branch="urun", tur="bot", unvan="uzman (pasif)", rank=4, lod=None, pasif=True,
                                raporHatti="Lingxi", gorev="test", botlar=dict(toplam=1, aktif=0, pasif=1)))
        D2["nodes"].append(dict(id="test-bos", ad="Test Boş", layer="dernek", branch="yk", tur="bos-koltuk", unvan="Üye", rank=4, lod="5", raporHatti="-", gorev="test"))
        pg = await b.new_page(viewport={"width": 1400, "height": 800})
        async def rota(route):
            await route.fulfill(status=200, content_type="application/json", body=json.dumps(D2))
        await pg.route("**/data.json", rota)
        await pg.goto(base)
        await pg.wait_for_selector("body[data-hazir='1']", timeout=30000)
        got2, exp2 = await oku(pg), hesapla(D2)
        ok(got2 == exp2 and got2 != exp, f"değiştirilmiş veri: ekran {got2} == hesaplanan {exp2} (gerçekten değişti: {got2 != exp})")
        await b.close()
    srv.shutdown()
    sys.exit(1 if fail else 0)

asyncio.run(main())
