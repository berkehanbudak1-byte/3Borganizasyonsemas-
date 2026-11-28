#!/usr/bin/env python3
"""Çalışma anı testi. playwright + chromium gerekir; klasörü kendisi sunar.
Sayaçlar data.json'dan gelir. Kenar çizilmez. Üç kod ikonu yerinde, diğerlerinde yok."""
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
        b = await p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage"])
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
        info = await pg.evaluate("""() => ({
          lines: window.__org.relationshipLines,
          edges: window.__org.edgesDrawn,
          svg: document.querySelectorAll('svg line').length,
          icons: [...document.querySelectorAll('.ikon')].map(e => e.dataset.icon).sort(),
          stars: window.__org.starCount
        })""")
        ok(info["lines"] == 0 and info["edges"] == 0 and info["svg"] == 0, f"ilişki çizgisi yok {info}")
        ok(info["icons"] == ["gece-nobeti", "not-ve-iletisim", "operasyon"], f"üç ikon {info['icons']}")
        ok(info["stars"] <= 3000, f"yıldız alanı sınırda {info['stars']}")
        await pg.evaluate("() => window.__org.sec('gece-nobeti')")
        await pg.wait_for_selector("#panel.acik .panel-ikon svg")
        ok(await pg.evaluate("() => document.querySelector('#panel .panel-ikon').dataset.icon === 'gece-nobeti'"), "Gece Nöbeti paneli ikonlu")
        await pg.evaluate("() => window.__org.sec('lumi')")
        await pg.wait_for_selector("#panel.acik h2")
        ok(await pg.evaluate("() => !document.querySelector('#panel .panel-ikon')"), "ikonu olmayan düğümde ikon yok")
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
