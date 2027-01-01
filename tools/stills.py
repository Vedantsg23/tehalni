"""Takes the pictures for browsers that can't show the 3D, and the one for links.

    npm run build && npx vite preview --port 4174 &
    python3 tools/stills.py            # needs playwright and pillow
"""

import io
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:4174/?still&soft"
OUT = Path(__file__).resolve().parent.parent / "public"
# the fort, the hour, the weather, which way to look
SHOTS = [
    ("rajgad", 6.8, "sea", 300), ("torna", 16.9, "clear", 118), ("sinhagad", 8.0, "clear", 215), ("purandar", 18.2, "clear", 262),
    ("raigad", 9.0, "clear", 205), ("lingana", 7.3, "sea", 250), ("lohagad", 8.6, "clear", 160), ("visapur", 7.0, "sea", 236),
    ("tikona", 17.5, "clear", 322), ("tung", 9.0, "clear", 118), ("korigad", 11.5, "rain", 60), ("rohida", 17.8, "clear", 335),
]  # prettier-ignore
only = sys.argv[1:]

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width": 1600, "height": 900})
    page.on("pageerror", lambda e: print("error:", e))
    page.goto(URL, wait_until="load")
    page.wait_for_function("window.world", timeout=240_000)
    page.add_style_tag(content="header, #about, #panel, #peaks { display: none !important }")
    page.evaluate("page.fit()")

    def shoot(fort, hour, sky, heading, after=""):
        page.evaluate(
            """([id, hour, sky, heading, after]) => {
              const f = land.forts.find((f) => f.id === id);
              world.prepare(f, true);
              tour.jump(f);
              tour.heading = heading;
              world.time = 40;
              page.set(hour, sky);
              (0, eval)(after);
              for (let i = 0; i < 2; i++) page.draw();
              world.gpu.gl.finish();
            }""",
            [fort, hour, sky, heading, after],
        )
        return Image.open(io.BytesIO(page.screenshot(timeout=240_000))).convert("RGB")

    (OUT / "stills").mkdir(exist_ok=True)
    for s in SHOTS:
        if not only or s[0] in only:
            shoot(*s).save(OUT / "stills" / f"{s[0]}.webp", quality=74, method=6)
            print(s[0])
    if not only or "card" in only:
        page = browser.new_page(viewport={"width": 1200, "height": 630})
        page.goto(URL, wait_until="load")
        page.wait_for_function("window.world", timeout=240_000)
        page.add_style_tag(content="#about, #panel, #peaks, header .live-only { display: none !important } .live header { padding: 3rem 3.4rem; max-width: 36rem } .live h1 { font-size: 4rem } .live header p { font-size: 1.5rem; opacity: 1 !important; visibility: visible !important }")
        page.evaluate("document.fonts.ready.then(() => page.fit())")
        shoot("rajgad", 6.8, "sea", 300, "tour.tilt = -4").save(OUT / "card.jpg", quality=86)
    browser.close()
