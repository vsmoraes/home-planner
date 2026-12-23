const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const port=Number(process.env.PHOTO_TEST_PORT||18794),url='http://127.0.0.1:'+port,server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
(async()=>{let browser;try{
for(let i=0;i<30;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox']});
const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,acceptDownloads:true});
const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('console',m.text().slice(0,500));});
await page.goto(url);await page.locator('#plan [data-id]').first().waitFor();
const click=async s=>{const el=page.locator(s);await el.waitFor({state:'visible',timeout:60000});await el.evaluate(b=>b.click());};
await click('#project-btn');await click('#photo-studio');await page.waitForURL('**/photo.html');
await page.waitForFunction(()=>!document.querySelector('#photo-render').disabled,{},{timeout:120000});
const opts=await page.locator('#photo-shot option').evaluateAll(a=>a.map(o=>({name:o.textContent,value:o.value})));
console.log('ROOMS',opts);
const shots=process.env.SINGLE_SHOT?[{name:process.env.SINGLE_SHOT,corner:process.env.CORNER||'2',edge:process.env.EDGE||'480',quality:process.env.QUALITY||'draft',file:'fidelity-'+(process.env.QUALITY||'draft')+'-'+process.env.SINGLE_SHOT.replace(/[^a-z]/gi,'-').toLowerCase()}]:[{name:'Living / dining / kitchen',corner:'2',edge:'480',quality:'draft',file:'fidelity-living-room'},{name:'Bedroom',corner:'0',edge:'320',quality:'draft',file:'fidelity-bedroom'}];
for(const shot of shots){
const room=opts.find(o=>o.name.toLowerCase().includes(shot.name.toLowerCase()));assert.ok(room,shot.name);
await page.locator('#photo-shot').selectOption(room.value);await page.locator('#photo-corner').selectOption(shot.corner);
await page.locator('#photo-resolution').selectOption(shot.edge);await page.locator('#photo-quality').selectOption(shot.quality);if(process.env.EXPOSURE)await page.locator('#photo-exposure').fill(process.env.EXPOSURE);
// Composition reference is a screenshot of the preview canvas, not the exported image.
await page.waitForTimeout(600);await page.locator('#photo-stage canvas:not(#photo-result)').screenshot({path:shot.file+'-composition.png'});
console.log('START',shot);await click('#photo-render');
await page.waitForFunction(()=>!document.querySelector('#photo-render').hidden,{},{timeout:900000});
console.log('END',await page.locator('#photo-status').textContent(),await page.locator('#photo-stage').evaluate(s=>({...s.dataset})));
assert.equal(await page.locator('#photo-download').isEnabled(),true);
assert.equal(await page.locator('#photo-stage').getAttribute('data-renderer'),'path-tracing');assert.ok(Number(await page.locator('#photo-stage').getAttribute('data-verified-rays'))>0);
const dl=page.waitForEvent('download');await click('#photo-download');const d=await dl;const file=await d.path();assert.equal(fs.readFileSync(file).subarray(1,4).toString(),'PNG');fs.copyFileSync(file,shot.file+'-render.png');
console.log('SAVED',shot.file+'-render.png');
await click('#photo-compose');
}
assert.deepEqual(errors,[]);await click('#photo-back');await page.waitForURL(url+'/');await page.locator('#plan [data-id]').first().waitFor();await click('[data-view="3d"]:visible');await page.locator('#three-canvas canvas').waitFor({timeout:60000});console.log('PASS actual exported photos and editor recovery');
}finally{await browser?.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});
