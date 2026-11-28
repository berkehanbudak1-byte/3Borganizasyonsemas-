#!/usr/bin/env python3
"""Çalışma anı testi: sayfa toplamları data.json'dan hesaplıyor mu?
Kullanım: python3 runtime_test.py   (playwright + chromium gerekir; klasörü kendisi sunar)
1) Gerçek data.json: ekrandaki sayaçlar = data.json'dan hesaplanan toplamlar, konsol hatası yok.
2) Değiştirilmiş data.json (fazladan 1 pasif bot, 1 boş koltuk eklenmiş) ağ katmanında araya girilir:
   sayaçlar buna göre değişmeli (kodda sabit sayı olsaydı değişmezdi)."""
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
        if b: t["toplam"] += b["toplam"]; t["aktif"] += b["aktif"]; t["pasif"] += b["pasif"]
        if n["tur"] == "bos-koltuk": t["bos"] += 1
    return t

async def oku(pg):
    return await pg.evaluate("""()=>Object.fromEntries([...document.querySelectorAll('#sayac [data-sayac]')].map(d=>[d.dataset.sayac, +d.querySelector('b').textContent]))""")

async def main():
    srv = serve(); base = f"http://127.0.0.1:{srv.server_address[1]}/index.html"
    D = json.load(open(os.path.join(ROOT, "data.json")))
    fail = 0
    def ok(c, m):
        nonlocal fail
        print(("GEÇTİ  " if c else "KALDI  ") + m); fail += (not c)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        # 1) gerçek veri
        pg = await b.new_page(viewport={"width": 1400, "height": 800}); logs = []
        pg.on("console", lambda m: logs.append((m.type, m.text)) if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: logs.append(("pageerror", str(e))))
        pg.on("requestfailed", lambda r: logs.append(("requestfailed", r.url)))
        await pg.goto(base); await pg.wait_for_selector("body[data-hazir='1']", timeout=30000)
        got, exp = await oku(pg), hesapla(D)
        ok(got == exp, f"gerçek data.json: ekran {got} == hesaplanan {exp}")
        ok(logs == [], f"konsol hatası/uyarısı yok {logs}")
        await pg.close()
        # 2) değiştirilmiş veri
        D2 = copy.deepcopy(D)
        D2["nodes"].append(dict(id="test-pasif", ad="Test Pasif", layer="as", branch="urun", tur="bot", unvan="uzman (pasif)", rank=4, lod=None, pasif=True,
                                raporHatti="Lingxi", gorev="test", botlar=dict(toplam=1, aktif=0, pasif=1)))
        D2["nodes"].append(dict(id="test-bos", ad="Test Boş", layer="dernek", branch="yk", tur="bos-koltuk", unvan="Üye", rank=4, lod="5", raporHatti="-", gorev="test"))
        pg = await b.new_page(viewport={"width": 1400, "height": 800})
        async def rota(route):
            await route.fulfill(status=200, content_type="application/json", body=json.dumps(D2))
        await pg.route("**/data.json", rota)
        await pg.goto(base); await pg.wait_for_selector("body[data-hazir='1']", timeout=30000)
        got2, exp2 = await oku(pg), hesapla(D2)
        ok(got2 == exp2 and got2 != exp, f"değiştirilmiş veri: ekran {got2} == hesaplanan {exp2} (gerçekten değişti: {got2 != exp})")
        await b.close()
    srv.shutdown()
    sys.exit(1 if fail else 0)
asyncio.run(main())
