import os
import shutil
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=None if os.environ.get('CI') else shutil.which('chromium'))
 page=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 page.set_default_timeout(6000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(e))
 page.goto(os.environ.get('GAME_URL', 'http://localhost:3000'))
 ev=page.evaluate
 def tap(a):page.locator(a).tap()
 def text(a):page.get_by_text(a,exact=True).first.tap()
 def shot(a):
  assert ev('document.getElementById("game").scrollLeft===0'),a
  page.wait_for_timeout(300);page.screenshot(path=f'{a}.jpg',quality=93)
 shot('start')
 page.touchscreen.tap(164,455)
 assert ev('s.hp')==95
 tap('#tab-upgrades');shot('upgrade');tap('.cost >> nth=0')
 assert ev('s.power===1&&s.coins===20')
 tap('#close');page.reload();assert ev('s.power===1&&s.hp===95')
 page.mouse.move(180,390);page.mouse.down();page.wait_for_timeout(340)
 page.wait_for_function('inside()')
 page.mouse.up()
 assert ev('s.totals[1]')==1
 page.mouse.down();page.wait_for_function('s.stage>1');page.mouse.up();page.wait_for_timeout(850)
 tap('#tab-shop');shot('shop');text('$0.99');text('Simulate')
 assert ev('s.gems')==61
 page.locator('.cost').nth(1).tap();assert ev('s.trail===1&&s.gems===46')
 tap('#tab-missions');ev('s.totals[0]=3;render()');text('Claim')
 assert ev('s.gems===51 && s.claims[0]===1')
 tap('#tab-mine')
 for level in [4,5,7,10,25]:
  ev(f's.stage={level};s.hp=1;update()')
  page.wait_for_timeout(250);page.touchscreen.tap(147,394)
  page.wait_for_function(f's.stage==={level+1}')
  if level%5==0:
   page.wait_for_function("view==='bonus'");shot('bonus')
   if level==5:
    page.reload();assert ev("view==='bonus'")
   text('Choose')
  else:page.wait_for_timeout(800)
 assert ev('s.perks[0]===3')
 tap('#tab-vault');text('Travel');text('Restart')
 assert ev('s.rank===1 && s.hp===100 && s.power===0 && s.perks[0]===0')
 tap('#gear');shot('settings');tap('#close')
 assert not errors,errors
 print('All interaction checks passed.')
