import subprocess, time, os, sys, urllib.request
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['node', 'tests/dbg_server.js'], cwd='/home/claude/kachuful'); time.sleep(1)
out = '/home/claude/shots'
VIEWS = {'desktop': (1440, 900), 'tablet': (820, 1180), 'phone': (390, 844), 'laptop': (1280, 640), 'landscape': (844, 390)}
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for name in sys.argv[1:] or VIEWS:
      w, h = VIEWS[name]
      ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=name in ('phone', 'tablet', 'landscape'))
      pg = ctx.new_page(); errs = []
      pg.on('pageerror', lambda e: errs.append(str(e)))
      pg.goto('http://127.0.0.1:3111/'); pg.wait_for_selector('.hero')
      pg.click('text=Create room'); pg.fill('#your-name', 'Amit Host'); pg.click('.btn.gold >> text=Create room')
      pg.wait_for_selector('.codecard .v'); code = pg.inner_text('.codecard .v').strip()
      bots = subprocess.Popen(['node', 'tests/bots.js', '3111', code, '5', '10000000'], cwd='/home/claude/kachuful')
      pg.wait_for_function('document.querySelectorAll(".prow .tg").length>=6'); time.sleep(.5)
      pg.screenshot(path=f'{out}/s-{name}-lobby.png')
      urllib.request.urlopen(f'http://127.0.0.1:3112/?code={code}&round=7&trick=1'); time.sleep(1.2)
      pg.wait_for_selector('.modal, .hand .card'); time.sleep(.8)
      pg.screenshot(path=f'{out}/s-{name}-play8.png')
      print(name, 'errors', errs)
      bots.terminate(); ctx.close()
    b.close()
finally:
  srv.terminate()
