"""Chromium functional/layout checks; requires Python playwright + Chromium.
Uses supplied HTML bytes; does not use the network or a file:// navigation.
"""
from pathlib import Path
import json, subprocess
from playwright.sync_api import sync_playwright
P=Path(__file__).resolve().parents[1]
html=(P/'standalone.html').read_text()
results={'engine':'Chromium via Playwright','errors':[],'layouts':[],'hashes':[]}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1)
    page.on('pageerror',lambda err:results['errors'].append(str(err)))
    page.set_content(html,wait_until='load')
    for w,h in [(1440,900),(390,844),(360,800),(320,740),(844,390)]:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(100)
        layout=page.evaluate('''()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,deckButtons:[...document.querySelectorAll('[data-deck]')].map(b=>({w:b.offsetWidth,h:b.offsetHeight})),pause:document.querySelector('#pause').getBoundingClientRect().toJSON(),canvas:document.querySelector('#field').getBoundingClientRect().toJSON()})''')
        results['layouts'].append(layout)
        assert layout['scrollWidth']<=w,(w,layout)
        assert layout['pause']['height']>=44
        assert layout['pause']['right']<=w,('Pause clipped',w,layout)
        assert all(x['h']>=44 for x in layout['deckButtons'])
        if w==390:page.screenshot(path=str(P/'review'/'phone-staging.png'))
    page.set_viewport_size({'width':1440,'height':900})
    for formation in ['pincer','picket','layered','ambush','high','rush']:
        cfg={'seed':42,'formation':formation,'enemyFormation':'layered'}
        browser_hash=page.evaluate('''cfg=>{const b=new OrbitLab.Battle(cfg);b.start();b.run();return b.digest();}''',cfg)
        script="const L=require('./sim.js');const b=new L.Battle("+json.dumps(cfg)+");b.start();b.run();console.log(b.digest());"
        node_hash=subprocess.check_output(['node','-e',script],cwd=P,text=True).strip()
        assert browser_hash==node_hash,(formation,browser_hash,node_hash)
        results['hashes'].append({'formation':formation,'node':node_hash,'chromium':browser_hash,'match':True})
    page.evaluate('lab.reset({formation:"layered",enemyFormation:"rush",mode:"auto"})')
    page.click('#pause');page.click('#pause')
    assert page.evaluate("lab.battle.started && lab.battle.paused")
    assert page.locator('[data-order="hunt"]').is_disabled()
    page.evaluate('lab.reset({mode:"limited"})');page.click('#pause');page.click('#pause')
    page.click('[data-deck="2"]');page.click('[data-order="hunt"]')
    assert page.evaluate('lab.battle.pending.length===1 && lab.battle.tokens[0]===1')
    page.click('#pause');page.wait_for_timeout(150);page.click('#pause')
    assert page.evaluate('lab.battle.commands[0].applied!==null')
    page.evaluate('lab.reset({mode:"auto"})');page.screenshot(path=str(P/'review'/'desktop-staging.png'))
    # Sequential samples cover the previously failing pause/resume transition.
    for n in range(108):page.evaluate('t=>lab.demoFrame(t)',n/2)
    assert not results['errors'],results['errors']
    page.screenshot(path=str(P/'review'/'desktop-watch.png'))
    browser.close()
(P/'review'/'browser-results.json').write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
