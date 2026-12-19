/** Optional browser regression; requires locally installed Playwright and Chromium.
 * Launch from the project root after npm run build. No external network required. */
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=18765, url='http://127.0.0.1:'+port;
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 let browser;
 try{
  for(let i=0;i<30;i++){try{if((await fetch(url)).ok)break;}catch{}await wait(100);}
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const mobile=viewport.width<600;
   const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url);await page.locator('#plan [data-id]').first().waitFor();
   const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('custom-home.project.v1')));
   const before=await saved();
   await page.locator('[data-view="3d"]').click();
   await page.locator('#three-canvas canvas').waitFor({timeout:20000});
   assert.match(await page.locator('#three-status').textContent(), /Tap a floor or wall/);
   await page.locator('[data-design="floor"]').click();
   await page.locator('#design-room').selectOption({index:1});
   await page.locator('#floor-material').selectOption('tile');
   await page.locator('#apply-floor').click();
   let data=await saved();assert.ok(Object.values(data.levels[0].roomFinishes).some(f=>f.material==='tile'));
   if(mobile)await page.locator('#design-close').click();
   await page.locator('[data-design="wall"]').click();
   await page.locator('#design-wall').selectOption({index:1});
   await page.locator('#wall-material').selectOption('brick');
   await page.locator('#wall-color').fill('#af7342');
   await page.locator('#apply-wall').click();
   data=await saved();assert.equal(data.levels[0].walls[0].finishes.left.color,'#af7342');
   await page.locator('#wall-side').selectOption('right');
   await page.locator('#wall-color').fill('#224466');await page.locator('#apply-wall').click();
   data=await saved();assert.equal(data.levels[0].walls[0].finishes.right.color,'#224466');
   if(mobile)await page.locator('#design-close').click();
   await page.locator('[data-design="cutout"]').click();
   await page.locator('#cutout-offset').fill('0.8');await page.locator('#cutout-width').fill('0.8');
   await page.locator('#cutout-height').fill('1');await page.locator('#cutout-sill').fill('0.9');
   await page.locator('#apply-cutout').click();
   data=await saved();assert.equal(data.levels[0].openings.filter(o=>o.kind==='cutout').length,1);
   await page.locator('#undo').click();assert.equal((await saved()).levels[0].openings.filter(o=>o.kind==='cutout').length,0);
   await page.locator('#redo').click();assert.equal((await saved()).levels[0].openings.filter(o=>o.kind==='cutout').length,1);
   await page.locator('[data-view="2d"]').click();await page.locator('#plan [data-id]').first().waitFor();
   assert.deepEqual((await saved()).levels[0].columns,before.levels[0].columns);
   await page.locator('[data-view="3d"]').click();await page.locator('#three-canvas canvas').waitFor();
   await page.reload();await page.locator('#three-canvas canvas').waitFor();
   assert.equal((await saved()).levels[0].openings.filter(o=>o.kind==='cutout').length,1);
   const layout=await page.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth,canvas:document.querySelector('#three-canvas canvas').getBoundingClientRect().width}));
   assert.ok(layout.scroll<=layout.w+1);assert.ok(layout.canvas>100);
   assert.deepEqual(errors,[]);
   console.log('PASS 3D finishes, cutout, undo/redo, persistence, 2D switch, layout',viewport);
   if(process.env.SMOKE_SCREENSHOTS)await page.screenshot({path:process.env.SMOKE_SCREENSHOTS+'/'+viewport.width+'.png'});
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
})().catch(err=>{console.error(err);process.exitCode=1;});
