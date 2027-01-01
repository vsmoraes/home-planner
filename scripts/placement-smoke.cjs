/** Run after npm run build with Playwright and a Chromium executable available. */
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=18771,server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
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
  await click('#furniture-catalog');
  // Search through the real catalogue and add an ordinary object.
  await page.locator('#furniture-search').fill('dining chair');
  await click('[data-product="dining-chair"]');
  await click('#catalog-place');
  await page.locator('.placement-marker:visible').waitFor({timeout:60000});
  const added=await saved();assert.equal(added.levels[0].furniture.length,n+1);
  assert.equal(added.levels[0].furniture.at(-1).product,'dining-chair');
  assert.match(await page.locator('#three-selected').textContent(),/selected/);
  assert.equal(await page.locator('#three-selected').getAttribute('aria-label'),'Locate Dining chair');
  assert.equal(await page.locator('#design-inspector.open').count(),0);
  assert.equal(await page.locator('#furniture-catalog').getAttribute('aria-expanded'),'false');
  const marker=await page.locator('.placement-marker').boundingBox(),canvas=await page.locator('#three-canvas').boundingBox();
  assert.ok(marker.x>=canvas.x&&marker.x+marker.width<=canvas.x+canvas.width&&marker.y>=canvas.y&&marker.y+marker.height<=canvas.y+canvas.height);
  await click('#three-selected');assert.equal((await saved()).levels[0].furniture.length,n+1);
  await page.locator('#undo').evaluate(b=>b.click());assert.equal((await saved()).levels[0].furniture.length,n);
  await page.locator('.placement-marker').waitFor({state:'hidden',timeout:60000});
  assert.deepEqual(errors,[]);console.log('PASS object insertion, reveal, Locate and undo',viewport);await page.close();
 }
}finally{await browser?.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});
