const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=18766,url='http://127.0.0.1:'+port,server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
(async()=>{let browser;try{
 await new Promise(r=>setTimeout(r,500));
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox']});
 for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:844,height:390}]){
  const page=await browser.newPage({viewport,hasTouch:viewport.width<900,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200));});
  await page.goto(url);await page.locator('#plan [data-id]').first().waitFor();
  const before=await page.evaluate(()=>localStorage.getItem('custom-home.project.v1'));
  await page.locator('[data-view="3d"]:visible').click();
  const host=page.locator('[data-quality]');await host.waitFor();await host.locator('canvas').waitFor();
  await page.waitForFunction(()=>Number(document.querySelector('[data-quality]')?.dataset.realisticAssets)>5,{},{timeout:90000});
  const stats=await host.evaluate(h=>({...h.dataset}));console.log('3D',viewport,stats);
  await page.locator('#three-plus').evaluate(b=>b.click());await page.locator('#three-minus').evaluate(b=>b.click());
  const box=await host.locator('canvas').boundingBox();await page.mouse.move(box.x+box.width*.3,box.y+box.height*.4);await page.mouse.down();await page.mouse.move(box.x+box.width*.4,box.y+box.height*.5,{steps:5});await page.mouse.up();
  if(process.env.SMOKE_SCREENSHOTS)try{await page.screenshot({path:process.env.SMOKE_SCREENSHOTS+'/'+viewport.width+'.png',timeout:10000});}catch(e){console.warn('Screenshot unavailable:',e.message.split('\n')[0]);}
  await page.locator('[data-view="2d"]:visible').evaluate(b=>b.click());await page.locator('#plan [data-id]').first().waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('custom-home.project.v1')),before);
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser?.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});
