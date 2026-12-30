#!/usr/bin/env python3
"""Test ONE Pizza Shop Lab lesson page in headless Chromium.

Usage:  python3 qa_page.py path/to/lesson.html [--out shots_dir] [--run 20]

Checks (PASS/FAIL each, exit code 1 if any fail):
  1. page loads with no page errors and no console errors
  2. every guided step can be clicked and the live caption changes between steps
  3. every control button (toolbar, controls, incident deck, replay) can be clicked
  4. every slider can be moved
  5. the page keeps running at top speed for --run seconds without errors
  6. the shop clock moves forward and never runs backwards during that run
     (a new "Day N" counts as forward)
  7. no horizontal overflow at 390px wide
  8. at 390px, lab picture text is at least 7px tall on screen
  9. at 390px, the top bar stays on one line
 10. with reduced motion on, no picture-guide label is left invisible
Saves screenshots <name>-1200.png and <name>-390.png to --out for you to look at.
Needs: pip install playwright --break-system-packages (Chromium already installed).
"""
import argparse, os, re, sys
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("page"); ap.add_argument("--out", default="."); ap.add_argument("--run", type=int, default=20)
a = ap.parse_args()
path = os.path.abspath(a.page); name = os.path.splitext(os.path.basename(path))[0]
os.makedirs(a.out, exist_ok=True)
results = []
def check(label, ok, detail=""):
    results.append(ok); print(("PASS " if ok else "FAIL ") + label + (f"  ({detail})" if detail else ""))

def clock_key(txt):
    """'Day 2 · 17:05' -> (2, 1025); 'Shop clock 25:22' -> (1, 1522); 'Minute 2.8 of 10' -> (1, 2.8)."""
    if not txt: return None
    d = re.search(r"day\s*(\d+)", txt, re.I); day = int(d.group(1)) if d else 1
    m = re.search(r"(\d+):(\d{2})(?::(\d{2}))?", txt)
    if m:
        v = int(m.group(1)) * 60 + int(m.group(2))
        if m.group(3): v = v * 60 + int(m.group(3))
        return (day, v)
    m = re.search(r"(\d+(?:\.\d+)?)", re.sub(r"day\s*\d+", "", txt, flags=re.I))
    return (day, float(m.group(1))) if m else None

SVG_TEXT = """() => { const out = [];
  for (const svg of document.querySelectorAll('.lab svg, .charts svg')) {
    const r = svg.getBoundingClientRect(), vb = svg.viewBox && svg.viewBox.baseVal;
    if (!vb || !vb.width || r.width < 150) continue;
    const k = r.width / vb.width;
    const sizes = [...svg.querySelectorAll('text')]
      .filter(t => t.textContent.trim() && !/^\\p{Extended_Pictographic}+$/u.test(t.textContent.trim()))
      .map(t => parseFloat(getComputedStyle(t).fontSize) * k);
    if (sizes.length) out.push([svg.id || '(no id)', Math.min(...sizes)]); }
  return out }"""
HIDDEN = """() => [...document.querySelectorAll('.pic *')]
  .filter(e => e.children.length === 0 && e.textContent.trim() && getComputedStyle(e).opacity === '0'
          && !e.classList.contains('ho'))
  .map(e => e.textContent.trim().slice(0, 30))"""

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1200, "height": 900})
    errs = []
    pg.on("pageerror", lambda e: errs.append("page: " + str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    pg.goto("file://" + path); pg.wait_for_timeout(1500)
    check("loads without errors", not errs, "; ".join(errs[:3]))

    # guided steps and caption
    steps = pg.locator(".step"); n = steps.count(); caps = []
    has_cap = pg.locator("#caption").count() > 0
    before = len(errs)
    for i in range(n):
        steps.nth(i).click(); pg.wait_for_timeout(1200)
        if has_cap: caps.append(pg.text_content("#caption") or "")
    if n == 0:
        print("SKIP guided steps: this page has none (e.g. a game page)")
    else:
        check(f"{n} steps clickable without errors", len(errs) == before, "; ".join(errs[before:before+3]))
        if has_cap:
            check("caption changes per step", len(set(caps)) == n, f"{len(set(caps))} different captions for {n} steps")
            check("caption never empty", all(c.strip() for c in caps))
        else:
            print("SKIP caption checks: no #caption on this page")

    # every button outside the steps
    before = len(errs); clicked = 0
    btns = pg.locator("main button:not(.step)")
    for i in range(btns.count()):
        bt = btns.nth(i)
        if bt.is_visible() and bt.is_enabled():
            bt.click(); clicked += 1; pg.wait_for_timeout(100)
    check(f"{clicked} control buttons clickable without errors", len(errs) == before, "; ".join(errs[before:before+3]))

    # sliders
    before = len(errs); rs = pg.locator("input[type=range]"); moved = 0
    for i in range(rs.count()):
        r = rs.nth(i)
        if not (r.is_visible() and r.is_enabled()): continue
        moved += 1
        for v in (r.get_attribute("min") or "0", r.get_attribute("max") or "100"):
            r.fill(v); r.dispatch_event("input"); r.dispatch_event("change"); pg.wait_for_timeout(100)
    check(f"{moved} sliders movable without errors", len(errs) == before)

    # long run at top speed (playing), sampling the clock every second.
    # Start from the first step so earlier button presses (incidents, resets) don't muddy the run.
    if n: steps.nth(0).click(); pg.wait_for_timeout(300)
    fast = pg.locator("[data-sp]")
    if fast.count() and fast.nth(fast.count() - 1).is_visible(): fast.nth(fast.count() - 1).click()
    play = pg.locator("#play")
    if play.count() and play.is_visible() and "Play" in (play.text_content() or ""): play.click()
    before = len(errs); has_clock = pg.locator("#clock").count() > 0 and pg.locator("#clock").is_visible()
    if not has_clock: print("SKIP clock checks: no shop clock on screen (e.g. a game between rounds)")
    samples = []
    for _ in range(a.run):
        pg.wait_for_timeout(1000)
        if has_clock: samples.append(pg.text_content("#clock") or "")
    check(f"runs {a.run} s at top speed without errors", len(errs) == before, "; ".join(errs[before:before+3]))
    if has_clock and samples:
        keys = [clock_key(s) for s in samples]
        back = [(samples[i-1], samples[i]) for i in range(1, len(keys))
                if keys[i] and keys[i-1] and keys[i] < keys[i-1]]
        check("shop clock advances", samples[0] != samples[-1], f"{samples[0]} -> {samples[-1]}")
        check("shop clock never runs backwards", not back, "; ".join(f"{x} -> {y}" for x, y in back[:3]))
    pg.screenshot(path=os.path.join(a.out, f"{name}-1200.png"))

    # phone width
    pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(800)
    sw, cw = pg.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
    check("no horizontal overflow at 390px", sw <= cw, f"{sw}px wide in {cw}px")
    small = [(i, round(px, 1)) for i, px in pg.evaluate(SVG_TEXT) if px < 7]
    check("lab picture text at least 7px at 390px", not small, ", ".join(f"#{i} {px}px" for i, px in small))
    if pg.locator("nav.top").count():
        h = pg.evaluate("document.querySelector('nav.top a').getBoundingClientRect().height")
        check("top bar on one line at 390px", h < 30, f"brand link {round(h)}px tall")
    pg.screenshot(path=os.path.join(a.out, f"{name}-390.png"), full_page=True)
    b.close()

    # reduced motion: picture guides must end up visible without animation
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 1200, "height": 900}, reduced_motion="reduce")
    pg = ctx.new_page(); pg.goto("file://" + path); pg.wait_for_timeout(800)
    pics = pg.locator(".pic")
    if pics.count():
        for i in range(pics.count()):
            pics.nth(i).scroll_into_view_if_needed(); pg.wait_for_timeout(250)
        pg.wait_for_timeout(600)
        hidden = pg.evaluate(HIDDEN)
        check("reduced motion: no picture-guide label left hidden", not hidden, ", ".join(hidden[:5]))
    else:
        print("SKIP reduced-motion check: no picture guide on this page")
    b.close()

print(f"\n{name}: {sum(results)}/{len(results)} checks passed. Screenshots in {os.path.abspath(a.out)}")
sys.exit(0 if all(results) else 1)
