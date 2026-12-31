import subprocess, sys, time, random, os, re
from playwright.sync_api import sync_playwright
PORT = 3111
srv = subprocess.Popen(['node', 'server/server.js'], env={**os.environ, 'PORT': str(PORT)}, cwd='/home/claude/kachuful')
time.sleep(1)
out = '/home/claude/shots'; os.makedirs(out, exist_ok=True)
VIEWS = {'desktop': (1440, 900), 'tablet': (820, 1180), 'phone': (390, 844)}
which = sys.argv[1:] or list(VIEWS)
nbots = 3
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for name in which:
      w, h = VIEWS[name]
      ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=(name != 'desktop'))
      pg = ctx.new_page()
      errs = []
      pg.on('pageerror', lambda e: errs.append(str(e)))
      pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'fonts' not in m.text and 'ERR_' not in m.text else None)
      pg.goto(f'http://127.0.0.1:{PORT}/')
      pg.wait_for_selector('.hero'); time.sleep(1.2)
      pg.screenshot(path=f'{out}/{name}-1-home.png')
      pg.click('text=Create room')
      pg.wait_for_selector('#your-name'); pg.fill('#your-name', 'Amit Host')
      pg.screenshot(path=f'{out}/{name}-2-setup.png')
      pg.click('.btn.gold >> text=Create room')
      pg.wait_for_selector('.codecard .v')
      code = pg.inner_text('.codecard .v').strip()
      subprocess.Popen(['node', 'tests/bots.js', str(PORT), code, str(nbots), '120'], cwd='/home/claude/kachuful')
      pg.wait_for_function('document.querySelectorAll(".prow .tg").length>=4'); time.sleep(0.6)
      pg.fill('.chatform input', 'Hello friends!'); pg.click('.chatform .btn'); time.sleep(0.4)
      pg.screenshot(path=f'{out}/{name}-3-lobby.png', full_page=True)
      pg.click('text=Start game')
      pg.wait_for_selector('.arena'); time.sleep(1.0)
      shots = set(); guard = 0
      while guard < 400:
        guard += 1
        time.sleep(0.25)
        if pg.query_selector('.results, .win'):
          break
        if pg.query_selector('.modal .bidbtn:not([disabled])'):
          if 'bid' not in shots:
            pg.screenshot(path=f'{out}/{name}-4-bid.png'); shots.add('bid')
          btns = pg.query_selector_all('.modal .bidbtn:not([disabled])')
          random.choice(btns).click(); continue
        if pg.query_selector('.me-line .btn.gold'):
          cards = pg.query_selector_all('.hand .card:not(.dim)')
          if cards:
            random.choice(cards).click(); time.sleep(0.3)
            if 'play' not in shots:
              pg.screenshot(path=f'{out}/{name}-5-play.png'); shots.add('play')
            pg.click('.me-line .btn.gold'); time.sleep(0.5)
            if 'trick' not in shots and pg.query_selector('.pc .card.winner'):
              pg.screenshot(path=f'{out}/{name}-6-trick.png'); shots.add('trick')
          continue
        rb = pg.query_selector('.modal .btn.gold:not([disabled])')
        if rb and 'Next round' in rb.inner_text() or (rb and 'final' in rb.inner_text().lower()):
          if 'round' not in shots:
            time.sleep(0.4); pg.screenshot(path=f'{out}/{name}-7-roundend.png'); shots.add('round')
          rb.click()
      # play to the end quickly
      end = time.time() + 240
      while time.time() < end and not pg.query_selector('.win'):
        time.sleep(0.15)
        if pg.query_selector('.modal .bidbtn:not([disabled])'):
          random.choice(pg.query_selector_all('.modal .bidbtn:not([disabled])')).click(); continue
        if pg.query_selector('.me-line .btn.gold'):
          cards = pg.query_selector_all('.hand .card:not(.dim)')
          if cards:
            random.choice(cards).click(); pg.click('.me-line .btn.gold')
          continue
        rb = pg.query_selector('.modal .btn.gold:not([disabled])')
        if rb: rb.click()
      time.sleep(0.8)
      pg.screenshot(path=f'{out}/{name}-8-results.png', full_page=True)
      print(name, 'finished', bool(pg.query_selector('.win')), 'errors:', errs[:5])
      ctx.close()
    b.close()
finally:
  srv.terminate()
  subprocess.run(['pkill', '-f', 'tests/bots.js'])
