/** Run after npm run build with Playwright and a Chromium executable available. */
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=18772,server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
(async()=>{let browser;try{
 const url='http://127.0.0.1:'+port;
 for(let i=0;i<30;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox']});
 for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:844,height:390}]){
  const mobile=viewport.width<900,page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  await page.addInitScript(()=>{Object.defineProperty(navigator,'deviceMemory',{value:2});Object.defineProperty(navigator,'hardwareConcurrency',{value:4});});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Exercise the intentional offline fallback too; asset loading is covered separately.
  await page.route('**/assets/**',r=>r.abort());
  await page.goto(url);await page.locator('#plan [data-id]').first().waitFor();
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('custom-home.project.v1')));
  const before=await saved(),n=before.levels[0].furniture.length;assert.equal(n,80);
  const click=async selector=>{const el=page.locator(selector);await el.waitFor({state:'visible',timeout:60000});await el.evaluate(b=>b.click());};
  await click('[data-view="3d"]:visible');await page.locator('#three-canvas canvas').waitFor({timeout:60000});
  await click('#precision-toggle');
  await click('#precision-multi');
  const ids=before.levels[0].furniture.slice(0,2).map(o=>o.id);
  for(const id of ids)await page.locator('#precision-object').selectOption(id);
  assert.match(await page.locator('#three-selected').textContent(),/2 objects/);
  await click('#precision-group');
  let group=(await saved()).levels[0].furniture.filter(o=>ids.includes(o.id));
  assert.ok(group[0].groupId);assert.equal(group[0].groupId,group[1].groupId);
  const x=group.map(o=>o.x);
  await click('[data-nudge="1,0"]');
  group=(await saved()).levels[0].furniture.filter(o=>ids.includes(o.id));
  assert.deepEqual(group.map(o=>o.x),x.map(v=>v+10));
  await click('#precision-lock');
  assert.ok((await saved()).levels[0].furniture.filter(o=>ids.includes(o.id)).every(o=>o.locked));
  assert.equal(await page.locator('[data-nudge="1,0"]').isDisabled(),true);
  await click('#precision-lock');
  assert.ok((await saved()).levels[0].furniture.filter(o=>ids.includes(o.id)).every(o=>!o.locked));
  await click('#precision-ungroup');
  assert.ok((await saved()).levels[0].furniture.filter(o=>ids.includes(o.id)).every(o=>!o.groupId));
  const options=await page.locator('#precision-room option').evaluateAll(o=>o.map(x=>x.value).filter(Boolean));
  assert.ok(options.length>1);
  const snapshot=JSON.stringify(await saved());
  await page.locator('#precision-room').selectOption(options[0]);
  await page.locator('#room-exit').waitFor({state:'visible'});
  assert.equal(await page.locator('#three-canvas').getAttribute('data-room-focus'),options[0]);
  assert.ok(Number(await page.locator('#three-canvas').getAttribute('data-visible-furniture'))<n);
  assert.equal(JSON.stringify(await saved()),snapshot);
  await click('#room-exit');
  assert.equal(Number(await page.locator('#three-canvas').getAttribute('data-visible-furniture')),n);
  await page.locator('#undo').evaluate(b=>b.click());
  assert.ok((await saved()).levels[0].furniture.filter(o=>ids.includes(o.id)).every(o=>o.groupId));
  assert.deepEqual(errors,[]);console.log('PASS precision selection, group, nudge, lock, room focus and undo',viewport);await page.close();
 }
}finally{await browser?.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});
