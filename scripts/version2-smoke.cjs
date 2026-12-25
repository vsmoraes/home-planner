/** Browser checks with the real local asset pack on desktop and economy on mobile. */
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=18774,url='http://127.0.0.1:'+port,server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
(async()=>{let browser;try{
 const M=await import('../src/domain/model.mjs'),F=await import('../src/domain/furniture.mjs');
 const fixture=M.blank('Module test'),l=fixture.levels[0],p=(x,y)=>({x,y});
 l.walls=[M.wall(p(0,0),p(6000,0)),M.wall(p(6000,0),p(6000,4000)),M.wall(p(6000,4000),p(0,4000)),M.wall(p(0,4000),p(0,0))];
 l.furniture=[F.createFurniture(F.getProduct('cabinet-base'),1500,1000,'module-host')];
 for(let i=0;i<30;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox']});
 for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:844,height:390}]){
  const mobile=viewport.width<900,page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  if(mobile)await page.addInitScript(()=>{Object.defineProperty(navigator,'deviceMemory',{value:2});Object.defineProperty(navigator,'hardwareConcurrency',{value:4});});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.locator('#plan [data-id]').first().waitFor();
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('custom-home.project.v1')));
  const before=await saved(),snapshot=JSON.stringify(before);
  const click=async selector=>{const el=page.locator(selector);await el.waitFor({state:'visible',timeout:60000});await el.evaluate(b=>b.click());};
  await click('[data-view="3d"]:visible');const host=page.locator('#three-canvas');await host.locator('canvas').waitFor({timeout:60000});
  if(!mobile)await page.waitForFunction(()=>Number(document.querySelector('#three-canvas').dataset.realisticAssets)>5,{},{timeout:90000});
  await click('#view-options');await click('[data-lighting="evening"]');
  assert.equal(await host.getAttribute('data-lighting'),'evening');
  await click('#walk-start');await page.locator('#walk-toolbar').waitFor({state:'visible'});
  assert.equal(await host.getAttribute('data-walking'),'true');
  assert.ok(await page.locator('#walk-room option').count()>1);
  const rooms=await page.locator('#walk-room option').evaluateAll(o=>o.map(x=>x.value).filter(Boolean));
  await page.locator('#walk-room').selectOption(rooms[0]);const initial=await host.getAttribute('data-walk-position');
  let moved=false;for(const direction of ['forward','left','right','back']){
   const box=await page.locator('[data-walk="'+direction+'"]').boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.waitForTimeout(330);await page.mouse.up();
   if(await host.getAttribute('data-walk-position')!==initial){moved=true;break;}
  }
  assert.ok(moved,'walk control must move the camera');
  assert.equal(JSON.stringify(await saved()),snapshot);
  await click('#walk-exit');assert.equal(await host.getAttribute('data-walking'),'false');
  await click('#view-options');await click('#immersive-start');assert.equal(await page.locator('#app.immersive').count(),1);
  assert.equal(await page.locator('.topbar').isVisible(),false);await click('#immersive-exit');
  await click('#view-options');await click('[data-lighting="day"]');await click('#view-options-close');
  await click('[data-view="2d"]:visible');
  if(mobile)await click('#mobile-menu');
  await click('#project-btn');await click('#variations');await page.locator('#variation-name').fill('Warm kitchen');await click('#create-variation');
  const variation=await saved();assert.equal(variation.variationOf,before.id);assert.notEqual(variation.id,before.id);
  await click('#inspector-toggle');await page.locator('#inspector [data-unit="imperial"]').evaluate(b=>b.click());assert.equal((await saved()).unit,'imperial');await click('#close-inspector');
  if(mobile)await click('#mobile-menu');await click('#project-btn');await click('#variations');await click('[data-variation-id="'+before.id+'"]');
  assert.equal(JSON.stringify(await saved()),snapshot);
  await page.evaluate(f=>{localStorage.setItem('custom-home.project.v1',JSON.stringify(f));localStorage.setItem('custom-home.view.v1','2d');},fixture);
  await page.reload();await page.locator('#plan [data-id]').first().waitFor();
  await click('[data-view="3d"]:visible');await host.locator('canvas').waitFor({timeout:60000});
  await click('#precision-toggle');await page.locator('#precision-object').selectOption('module-host');
  await click('#quick-module');await page.locator('#module-product').selectOption('cabinet-base-400');await click('#module-right');
  let list=(await saved()).levels[0].furniture;assert.equal(list.length,2);assert.equal(list[1].x,2000);assert.equal(list[1].y,1000);
  assert.equal(list[1].width,400);
  await click('#precision-multi');await page.locator('#precision-object').selectOption('module-host');await click('#module-countertop');
  list=(await saved()).levels[0].furniture;assert.equal(list.length,3);assert.equal(list[2].width,1000);assert.equal(list[2].elevation,900);
  await page.locator('#undo').evaluate(b=>b.click());assert.equal((await saved()).levels[0].furniture.length,2);
  assert.deepEqual(errors,[]);console.log('PASS walkthrough, lights, immersive view, variations, module run and undo',viewport);await page.close();
 }
}finally{await browser?.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});

