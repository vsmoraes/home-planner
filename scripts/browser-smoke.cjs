/** Optional browser regression; requires locally installed Playwright and Chromium.
 * Launch from the project root after npm run build. No external network required. */
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=18765, url='http://127.0.0.1:'+port;
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const THREE=await import('three'); const M=await import('../dist/model.mjs');const {sceneGeometry}=await import('../dist/geometry3d.mjs');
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
   // Unit settings must be reachable with nothing selected, and the bottom mode switch
   // must remain clickable while the properties sheet is open.
   if(mobile)await page.locator('#inspector-toggle').click();
   await page.locator('#inspector [data-unit="imperial"]').click();
   assert.equal((await saved()).unit,'imperial');
   assert.deepEqual((await saved()).levels,before.levels);
   assert.equal(await page.locator('#inspector [data-unit="imperial"]').getAttribute('aria-pressed'),'true');
   await page.locator('#undo').click();assert.equal((await saved()).unit,'metric');
   await page.locator('#redo').click();assert.equal((await saved()).unit,'imperial');
   await page.locator('#inspector [data-unit="metric"]').click();
   const gridRange=page.locator('#f-grid-slider');
   await gridRange.press('ArrowUp');assert.equal((await saved()).grid,260);
   assert.equal(await page.locator('#f-grid').inputValue(),'0.26');
   await page.locator('#undo').click();assert.equal((await saved()).grid,250);
   await page.locator('#redo').click();assert.equal((await saved()).grid,260);
   await page.locator('#undo').click();assert.equal((await saved()).grid,250);

   await page.locator('[data-view="3d"]:visible').click();
   await page.locator('#three-canvas canvas').waitFor({timeout:20000});
   assert.match(await page.locator('#three-status').textContent(), /Tap a surface or opening/);
   await page.locator('#three-properties').click();
   assert.equal(await page.locator('#design-title').textContent(),'Project properties');
   assert.equal(await page.locator('#surface-picker,#object-choice').count(),0);
   assert.ok(await page.locator('[id="3d-f-grid"]').isVisible());
   await page.locator('[id="3d-f-grid"]').fill('0.5');await page.locator('[id="3d-f-grid"]').press('Tab');
   assert.equal((await saved()).grid,500);
   await page.locator('[id="3d-f-defaultHeight"]').fill('2.8');await page.locator('[id="3d-f-defaultHeight"]').press('Tab');
   assert.equal((await saved()).defaultHeight,2800);
   await page.locator('#design-properties [data-toggle="showGrid"]').click();
   assert.equal((await saved()).showGrid,false);
   await page.locator('#design-inspector [data-unit="imperial"]').click();
   assert.equal((await saved()).unit,'imperial');
   await page.locator('[data-view="2d"]:visible').click();
   if(mobile)await page.locator('#inspector-toggle').click();
   assert.equal(await page.locator('#inspector [data-unit="imperial"]').getAttribute('aria-pressed'),'true');
   await page.locator('#inspector [data-unit="metric"]').click();
   await page.locator('[data-view="3d"]:visible').click();
   await page.locator('#three-canvas canvas').waitFor();
   const canvas=page.locator('#three-canvas canvas');
   async function selectPoint(x,y,z,top=true){
     if(await page.locator('#design-close').isVisible())await page.locator('#design-close').click();
     await page.locator(top?'#three-top':'#three-reset').click();
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const l=(await saved()).levels[0],{bounds:b,origin,height}=sceneGeometry(l),rect=await canvas.boundingBox();
     const extent=Math.max(2,Math.hypot(b.width,b.height,height)/1000),aspect=rect.width/rect.height;
     const camera=new THREE.PerspectiveCamera(42,aspect,.05,100);
     const target=new THREE.Vector3(0,height/2000,0),d=extent*.60/(Math.tan(42*Math.PI/360)*Math.min(1,aspect))*1.12;
     const direction=top?new THREE.Vector3(0,Math.cos(.03),Math.sin(.03)).multiplyScalar(Math.hypot(1,.015)):new THREE.Vector3(.92,.9,1.05).normalize();
     camera.position.copy(target).addScaledVector(direction,d);camera.lookAt(target);camera.updateMatrixWorld();
     const p=new THREE.Vector3((x-origin.x)/1000,y/1000,(z-origin.z)/1000).project(camera);
     const position={x:(p.x+1)*rect.width/2,y:(1-p.y)*rect.height/2};
     if(mobile)await canvas.tap({position});else await canvas.click({position});
     await page.locator('#design-inspector.open').waitFor();
   }
   // Orbit, pan and zoom don't change the plan or replace the canvas.
   const beforeMotion=await saved(),rect=await canvas.boundingBox();
   await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
   await page.mouse.down();await page.mouse.move(rect.x+rect.width/2+40,rect.y+rect.height/2+25,{steps:10});await page.mouse.up();
   await page.mouse.down({button:'right'});await page.mouse.move(rect.x+rect.width/2+10,rect.y+rect.height/2+10,{steps:10});await page.mouse.up({button:'right'});
   await page.locator('#three-plus').click();await page.locator('#three-minus').click();
   assert.deepEqual(await saved(),beforeMotion);assert.equal(await page.locator('#design-inspector.open').count(),0);
   await selectPoint(2770,3,2250);
   await page.locator('[data-material="tile"]').click();
   let data=await saved();assert.ok(Object.values(data.levels[0].roomFinishes).some(f=>f.material==='tile'));
   await page.locator('#design-close').click();
   await selectPoint(1000,2700,0);
   await page.locator('[data-material="brick"]').click();
   await page.locator('[data-color="#bf8e78"]').click();
   data=await saved();assert.equal(data.levels[0].walls[0].finishes.left.color,'#bf8e78');
   await page.locator('#wall-side').selectOption('right');
   await page.locator('[data-color="#49677c"]').click();
   data=await saved();assert.equal(data.levels[0].walls[0].finishes.right.color,'#49677c');
   await page.locator('#new-cutout').click();
   data=await saved();assert.equal(data.levels[0].openings.filter(o=>o.kind==='cutout').length,1);
   await page.locator('#undo').click();assert.equal((await saved()).levels[0].openings.filter(o=>o.kind==='cutout').length,0);
   await page.locator('#redo').click();assert.equal((await saved()).levels[0].openings.filter(o=>o.kind==='cutout').length,1);
   const win=before.levels[0].openings.find(o=>o.kind==='window'&&o.wallId===before.levels[0].walls[2].id);
   const wp=M.at(before.levels[0].walls[2],win.offset);await selectPoint(wp.x,win.sill+win.height/2,wp.y,false);
   assert.equal(await page.locator('#raise-opening,#lower-opening').count(),0);
   assert.equal(await page.locator('#design-inspector .measurement-settings').isVisible(),false);
   const elev=page.locator('#opening-sill-slider');await elev.press('ArrowUp');
   assert.equal((await saved()).levels[0].openings.find(o=>o.id===win.id).sill,win.sill+50);
   await page.locator('#undo').click();assert.equal((await saved()).levels[0].openings.find(o=>o.id===win.id).sill,win.sill);
   await page.locator('#redo').click();assert.equal((await saved()).levels[0].openings.find(o=>o.id===win.id).sill,win.sill+50);
   await selectPoint(wp.x,win.sill+win.height/2,wp.y,false);
   await page.locator('#opening-sill').fill('0.5');await page.locator('#opening-sill').press('Tab');assert.equal((await saved()).levels[0].openings.find(o=>o.id===win.id).sill,500);
   await page.locator('#opening-width').fill('1.5');await page.locator('#opening-width').press('Tab');assert.equal((await saved()).levels[0].openings.find(o=>o.id===win.id).width,1500);
   const door=before.levels[0].openings.find(o=>o.kind==='door');
   const dw=before.levels[0].walls.find(w=>w.id===door.wallId),dp=M.at(dw,500);await selectPoint(dp.x,dw.height,dp.y);await page.locator('[data-opening="'+door.id+'"]').click();
   await page.locator('#opening-height').fill('2.2');await page.locator('#opening-height').press('Tab');assert.equal((await saved()).levels[0].openings.find(o=>o.id===door.id).height,2200);
   const col=before.levels[0].columns[0];await selectPoint(col.x+110,col.height,col.y+110);
   await page.locator('[data-color="#bf8e78"]').click();await page.locator('[data-material="plaster"]').click();
   await page.locator('#column-width').fill('0.4');await page.locator('#column-width').press('Tab');
   assert.equal((await saved()).levels[0].columns[0].finish.color,'#bf8e78');assert.equal((await saved()).levels[0].columns[0].width,400);
   await page.locator('[data-view="2d"]:visible').click();await page.locator('#plan [data-id]').first().waitFor();
   assert.equal((await saved()).levels[0].columns[0].width,400);
   await page.locator('[data-view="3d"]:visible').click();await page.locator('#three-canvas canvas').waitFor();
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
