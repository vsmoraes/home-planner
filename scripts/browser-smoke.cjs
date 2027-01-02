/** Optional browser regression; requires locally installed Playwright and Chromium.
 * Launch from the project root after npm run build. No external network required. */
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=18765, url='http://127.0.0.1:'+port;
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const THREE=await import('three'); const M=await import('../src/domain/model.mjs');const {sceneGeometry}=await import('../src/domain/geometry3d.mjs');const {CATALOG,searchCatalog}=await import('../src/domain/furniture.mjs');
 let browser;
 try{
  for(let i=0;i<30;i++){try{if((await fetch(url)).ok)break;}catch{}await wait(100);}
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});

  async function showProjectMenu(page){if(await page.locator('#mobile-menu').isVisible() && !await page.locator('#mobile-menu-panel').isVisible())await page.locator('#mobile-menu').click();}
  async function historyRedo(page){
    const wasOpen=await page.locator('#inspector.open').isVisible(), designOpen=await page.locator('#design-inspector.open').isVisible();
    if(!await page.locator('#redo').isVisible())await showProjectMenu(page);
    await page.locator('#redo').click();
    if(wasOpen)await properties(page);
    if(designOpen)await properties(page,true);
  }
  async function properties(page,three=false){
    const panel=page.locator(three?'#design-inspector':'#inspector');
    if(!await panel.isVisible()){
      if(await page.locator('#studio-selection-edit').isVisible()){await page.locator('#studio-selection-edit').click();}
      else if(await page.locator('#studio-selection-name').getAttribute(three?'data-three-key':'data-plan-key')){await page.locator(three?'#three-properties':'#inspector-toggle').evaluate(el=>el.click());}
      else if(await page.locator('#mobile-menu').isVisible()){await showProjectMenu(page);await page.locator('#project-settings').click();}
      else if(three){await page.locator('#studio-materials').click();}
      else{await page.locator('#more-tools').click();await page.locator('#drawing-extra-grid [data-command="project-settings"]').click();}
    }
    await panel.waitFor({state:'visible'});
    if(await panel.getAttribute('data-quick-mode')!=='full'&&await panel.locator('.quick-property-expand').isVisible())await panel.locator('.quick-property-expand').click();
  }
  async function dismissProperties(page,three=false){
    const panel=page.locator(three?'#design-inspector':'#inspector');
    const close=panel.locator(three?'#design-close':'#close-inspector');
    if(await close.isVisible())await close.evaluate(el=>el.click());
    if(await panel.locator('.quick-property-close').isVisible())await panel.locator('.quick-property-close').click();
  }
  async function removeSelected(page,three=false){
    await properties(page,three);
    await page.locator((three?'#design-inspector':'#inspector')+' .editor-action-footer [data-command="'+(three?'three-quick-delete':'quick-delete')+'"]').click();
  }
  async function property(page,selector){
    const target=page.locator(selector).first();
    const group=await target.evaluate(el=>{const section=el.closest('[data-editor-group]');const panel=el.closest('#inspector,#design-inspector');return section&&panel?{group:section.dataset.editorGroup,panel:panel.id}:null;});
    if(group){
      if(!(await page.locator('#'+group.panel).isVisible()))await properties(page,group.panel==='design-inspector');
      const tab=page.locator('#'+group.panel+' [data-editor-tab="'+group.group+'"]');
      if(await tab.isVisible()&&await tab.getAttribute('aria-selected')!=='true')await tab.click();
      if(selector.endsWith('-slider')){
        const field=page.locator(selector.slice(0,-7));await field.focus();
      }
    }
    return target;
  }
  async function viewControl(page,selector){
    // On phones the catalog covers the dock until it is closed.
    if(await page.locator('#app').getAttribute('data-layout')==='compact-sheet'&&await page.locator('#object-panel').isVisible())await page.locator('#catalog-close').click();
    if(!await page.locator(selector).isVisible()){
      if(!await page.locator('#view-options-panel').isVisible())await page.locator(await page.locator('#view-options').isVisible()?'#view-options':'#studio-more').click();
    }
    await page.locator(selector).click();
    if(await page.locator('#view-options-panel').isVisible())await page.locator('#view-options-close').click();
  }
  // Catalog layout is independent of WebGL. Check the real canvas rectangle,
  // the single launcher, and orientation changes at common mobile sizes.
  for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:844,height:390}]){
   const page=await browser.newPage({viewport,hasTouch:viewport.width<900,reducedMotion:'reduce'});
   await page.goto(url);await page.locator('#plan [data-id]').first().waitFor();
   const savedExample=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('custom-home.project.v1')));
   const first=await savedExample();assert.equal(first.levels[0].furniture.length,80);
   if(viewport.width<=900)await page.locator('#mobile-menu').click();await page.locator('#project-btn').click();await page.locator('#example').click();
   await page.locator('#confirm-new').click();
   const loaded=await savedExample();assert.notEqual(loaded.id,first.id);assert.equal(loaded.levels[0].furniture.length,80);
   await page.locator('#undo').click();assert.equal((await savedExample()).id,first.id);
   await historyRedo(page);assert.equal((await savedExample()).id,loaded.id);
   await page.reload();await page.locator('#plan [data-id]').first().waitFor();
   assert.deepEqual(await savedExample(),loaded);
   // Wait for the initial responsive layout and font metrics before retaining nodes.
   await page.evaluate(()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
   // Ensure the large SVG keeps the same model DOM nodes while panning and
   // while zooming; only camera transform, grid and scale-dependent details change.
   await page.evaluate(()=>{window.__planNodes={wall:document.querySelector('#plan [data-id]'),furniture:document.querySelector('#plan [data-furniture-id]'),dimension:document.querySelector('#plan [data-room-dimension]')};});
   const beforeView=await page.locator('#plan').getAttribute('viewBox'),rect=await page.locator('#plan').boundingBox();
   await page.keyboard.down('Shift');await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.5+25,rect.y+rect.height*.5+18,{steps:10});await page.mouse.up();await page.keyboard.up('Shift');
   assert.notEqual(await page.locator('#plan').getAttribute('viewBox'),beforeView);
   assert.ok(await page.evaluate(()=>window.__planNodes.wall===document.querySelector('#plan [data-id]')&&window.__planNodes.furniture===document.querySelector('#plan [data-furniture-id]')&&window.__planNodes.dimension===document.querySelector('#plan [data-room-dimension]')));
   await page.locator('#zoom-in').click();
   assert.ok(await page.evaluate(()=>window.__planNodes.furniture===document.querySelector('#plan [data-furniture-id]')));
   assert.deepEqual(await savedExample(),loaded);
   const launcher=page.locator('#furniture-catalog'),drawer=page.locator('#object-panel'),stage=page.locator('#canvas-stage');
   assert.equal(await launcher.isVisible(),false);
   await page.locator('[data-view="3d"]:visible').click();
   await launcher.waitFor();assert.equal(await drawer.isVisible(),false);
   const full=await stage.boundingBox(),workspace=await page.locator('.workspace').boundingBox();
   assert.ok(Math.abs(full.width-workspace.width)<2,'closed 3D catalog reserves no width');
   await launcher.click();await drawer.waitFor();assert.equal(await launcher.getAttribute('aria-expanded'),'true');
   const open=await stage.boundingBox();
   if(viewport.width===390){assert.deepEqual(open,full,'portrait catalog floats over the scene');const peek=await drawer.boundingBox();assert.ok(peek.height<=viewport.height*.65+2,'catalog peek cap');await page.locator('#catalog-expand').click();await page.waitForFunction(h=>document.querySelector('#object-panel').getBoundingClientRect().height>h,peek.height);assert.ok((await drawer.boundingBox()).height>peek.height);await page.locator('#catalog-expand').click();await page.waitForFunction(h=>document.querySelector('#object-panel').getBoundingClientRect().height<=h+1,peek.height);}
   else{assert.ok(open.width<full.width&&Math.abs(open.height-full.height)<2,'landscape/desktop catalog opens beside canvas');}
   await page.locator('#furniture-search').fill('not-an-object-xyz');
   await page.locator('#catalog-show-all').waitFor();
   await page.locator('#catalog-show-all').click();
   assert.equal(await page.locator('.catalog-item').count(),CATALOG.length);
   await page.locator('#furniture-search').fill('couch');
   assert.ok(await page.locator('.catalog-item').count()>=3);
   await page.locator('#clear-catalog-search').click();
   assert.equal(await page.locator('#furniture-search').inputValue(),'');
   if(!await page.locator('#object-panel').isVisible()) await page.locator('#furniture-catalog').click();
   await page.locator('#furniture-search').fill('double bed');
   assert.deepEqual(await page.locator('.catalog-item').evaluateAll(items=>items.map(item=>item.dataset.product)),searchCatalog('double bed').map(p=>p.id));assert.equal(await page.locator('[data-product="bed-double"]').count(),1);
   await page.waitForFunction(()=>document.querySelector('[data-product="bed-double"] img')?.naturalWidth===288);
   if(viewport.width===390){
    await page.setViewportSize({width:844,height:390});
    await page.waitForFunction(()=>document.querySelector('#app').dataset.layout==='compact-side');
    const side=await drawer.boundingBox(),canvas=await stage.boundingBox();
    assert.ok(side.x+side.width<=canvas.x+2,'catalog moves to the left when rotated');
    assert.equal(await page.locator('#furniture-search').inputValue(),'double bed');
    await page.setViewportSize(viewport);
    await page.waitForFunction(()=>document.querySelector('#app').dataset.layout==='compact-sheet');
   }
   await page.locator('#catalog-close').click();assert.equal(await drawer.isVisible(),false);
   assert.equal(await launcher.getAttribute('aria-expanded'),'false');
   const again=await stage.boundingBox(); assert.ok(Math.abs(again.width-full.width)<2&&Math.abs(again.height-full.height)<2,'closing reclaims canvas');
   await launcher.click();assert.equal(await page.locator('#furniture-search').inputValue(),'double bed');
   await page.locator('[data-product="bed-double"]').click();if(await page.locator('#catalog-place').isVisible())await page.locator('#catalog-place').click(); assert.equal(await drawer.isVisible(),false);
   assert.match(await page.locator('#three-selected').textContent(),/Double bed selected/);
   await page.locator('[data-view="2d"]:visible').click();assert.equal(await launcher.isVisible(),false);
   await page.close();
  }
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const mobile=viewport.width<600;
   const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(project=>{if(!localStorage.getItem('custom-home.project.v1'))localStorage.setItem('custom-home.project.v1',JSON.stringify(project));},M.sample());
   await page.goto(url);await page.locator('#plan [data-id]').first().waitFor();
   const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('custom-home.project.v1')));
   const before=await saved();
   assert.ok(await page.locator('[data-room-dimension]').count()>=10,'internal room dimensions visible');
   const roomMeasurements=await page.locator('[data-room-dimension]').allTextContents();
   assert.ok(roomMeasurements.some(t=>t.includes('5.53 m'))||roomMeasurements.some(t=>t.includes('5.52 m')),'clear living room wall span excludes wall thickness');
   const plan=page.locator('#plan'),rect2=await plan.boundingBox();
   assert.equal(await page.locator('#properties-label').textContent(),'Project properties');
   assert.equal(await page.locator('#fit').count(),0);
   if(!mobile){
     const old=await plan.getAttribute('viewBox');
     await page.keyboard.down('Shift');await page.mouse.move(rect2.x+rect2.width*.5,rect2.y+rect2.height*.5);await page.mouse.down();await page.mouse.move(rect2.x+rect2.width*.5+30,rect2.y+rect2.height*.5+20);await page.mouse.up();await page.keyboard.up('Shift');
     assert.notEqual(await plan.getAttribute('viewBox'),old);assert.deepEqual(await saved(),before);
     await page.locator('#fit-btn').click();
   }
   const wallGroup=page.locator('#plan g[data-id="'+before.levels[0].walls[0].id+'"]').first(),wr=await wallGroup.boundingBox();
   await page.mouse.move(wr.x+10,wr.y+wr.height/2);await page.mouse.down();await page.mouse.move(wr.x+35,wr.y+wr.height/2+30,{steps:5});await page.mouse.up();
   assert.deepEqual((await saved()).levels,before.levels,'unselected wall did not move');
   await page.locator('[data-tool="wall"]').click();
   // Draw inside the living room wherever the current layout centres the plan.
   const [from,to]=await plan.evaluate((svg,points)=>points.map(p=>{const pt=svg.createSVGPoint();pt.x=p[0];pt.y=p[1];const s=pt.matrixTransform(svg.getScreenCTM());return [s.x,s.y];}),[[1200,2600],[3600,2600]]);
   await page.mouse.move(...from);await page.mouse.down();
   await page.mouse.move(...to,{steps:8});
   assert.ok(await page.locator('[data-draw-preview]').isVisible());assert.deepEqual((await saved()).levels,before.levels);
   await page.mouse.up();assert.equal((await saved()).levels[0].walls.length,before.levels[0].walls.length+1);
   assert.equal(await page.locator('.tool[data-tool="select"]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#inspector.open').count(),mobile?1:0);
   assert.ok(await page.locator('#inspector').isVisible()||await page.locator('#studio-selection-bar').isVisible()||await page.locator('#studio-plan-delete').isVisible());await properties(page);assert.ok(await page.locator('#inspector.open').isVisible());await dismissProperties(page);
   assert.ok(await page.locator('#studio-selection-name').getAttribute('data-plan-key'));await page.locator('#undo').click();assert.deepEqual((await saved()).levels,before.levels);

   // Unit settings must be reachable with nothing selected, and the bottom mode switch
   // must remain clickable while the properties sheet is open.
   await properties(page);
   await (await property(page,'#inspector [data-unit="imperial"]')).click();
   assert.equal((await saved()).unit,'imperial');
   assert.deepEqual((await saved()).levels,before.levels);
   assert.equal(await page.locator('#inspector [data-unit="imperial"]').getAttribute('aria-pressed'),'true');
   await page.locator('#undo').click();assert.equal((await saved()).unit,'metric');
   await historyRedo(page);assert.equal((await saved()).unit,'imperial');
   await (await property(page,'#inspector [data-unit="metric"]')).click();
   await (await property(page,'#inspector [data-appearance="dark"]')).click();
   assert.equal(await page.locator('html').getAttribute('data-appearance'),'dark');
   assert.deepEqual((await saved()).levels,before.levels);
   await (await property(page,'#inspector [data-appearance="light"]')).click();
   assert.equal(await page.locator('html').getAttribute('data-appearance'),'light');
   const gridRange=await property(page,'#f-grid-slider');
   await gridRange.press('ArrowUp');assert.equal((await saved()).grid,260);
   assert.equal(await page.locator('#f-grid').inputValue(),'0.26');
   await page.locator('#undo').click();assert.equal((await saved()).grid,250);
   await historyRedo(page);assert.equal((await saved()).grid,260);
   await page.locator('#undo').click();assert.equal((await saved()).grid,250);

   await page.locator('[data-view="3d"]:visible').click();
   await page.locator('#three-canvas canvas').waitFor({timeout:20000});
   assert.match(await page.locator('#three-status').textContent(), /Tap to select/);
   if(await page.locator('#furniture-catalog').getAttribute('aria-expanded')==='false')await page.locator('#furniture-catalog').click();
   assert.equal(await page.locator('.catalog-item').count(),CATALOG.length);
   assert.ok(await page.locator('.object-panel').isVisible());
   assert.equal(await page.locator('#three-properties-label').textContent(),'Project properties');
   assert.equal(await page.locator('#three-cutaway').getAttribute('aria-pressed'),'true');
   await viewControl(page,'#three-cutaway');assert.equal(await page.locator('#three-cutaway').getAttribute('aria-pressed'),'false');
   await viewControl(page,'#three-cutaway');assert.deepEqual((await saved()).levels,before.levels);
   if(!await page.locator('#object-panel').isVisible()) await page.locator('#furniture-catalog').click();
   await page.locator('#furniture-search').fill('double bed');
   assert.deepEqual(await page.locator('.catalog-item').evaluateAll(items=>items.map(item=>item.dataset.product)),searchCatalog('double bed').map(p=>p.id));assert.equal(await page.locator('[data-product="bed-double"]').count(),1);
   await page.locator('[data-product="bed-double"]').click();if(await page.locator('#catalog-place').isVisible())await page.locator('#catalog-place').click();
   let f=(await saved()).levels[0].furniture[0];const initialRotation=f.rotation;assert.equal(f.width,1600);
   assert.equal(await page.locator('#design-inspector.open').count(),mobile?1:0);assert.match(await page.locator('#three-selected').textContent(),/Double bed selected/);assert.equal(await page.locator('#three-properties-label').textContent(),'Double bed properties');
   if(!mobile)await page.locator('[data-transform="rotate"]').click();
   await page.locator('.handle-rotate:visible').press('ArrowRight');
   assert.equal((await saved()).levels[0].furniture[0].rotation,initialRotation+1);
   await page.locator('#undo').click();
   assert.equal((await saved()).levels[0].furniture[0].rotation,initialRotation);
   if(!mobile)await page.locator('[data-transform="resize"]').click();
   await page.locator('.handle-resize:visible').first().press('ArrowRight');
   assert.notEqual((await saved()).levels[0].furniture[0].width,1600);
   await page.locator('#undo').click();
   assert.equal((await saved()).levels[0].furniture[0].width,1600);
   await properties(page,true);
   if(mobile){await page.locator('#design-inspector .quick-property-expand').click();await page.waitForFunction(()=>document.querySelector('#design-inspector').dataset.quickMode==='pill');assert.ok(await page.locator('.handle-rotate:visible').isVisible());await properties(page,true);}
   assert.equal(await page.locator('#design-title').textContent(),'Double bed');
   assert.equal(await page.locator('#furniture-width,#furniture-height,#furniture-depth').count(),3);assert.equal(await page.locator('#furniture-elevation').count(),0);
   assert.equal((await saved()).levels[0].furniture[0].width,1600);
   assert.ok(await page.locator('.furniture-summary img').evaluate(img=>img.complete&&img.naturalWidth>0));
   await (await property(page,'#furniture-rotation-slider')).press('ArrowUp');assert.equal((await saved()).levels[0].furniture[0].rotation,initialRotation+1);
   await (await property(page,'[data-furniture-material="fabric"]')).click();
   assert.equal((await saved()).levels[0].furniture[0].material,'fabric');
   await page.locator('#design-inspector-direct-actions [data-command=quick-duplicate]').click();assert.equal((await saved()).levels[0].furniture.length,2);
   assert.equal(await page.locator('#design-inspector.open').count(),mobile?1:0);await removeSelected(page,true);assert.equal((await saved()).levels[0].furniture.length,1);
   await page.locator('[data-view="2d"]:visible').click();
   assert.equal(await page.locator('#plan [data-furniture-id]').count(),1);
   assert.equal(await page.locator('#plan [data-furniture-id]').getAttribute('data-id'),await page.locator('#plan [data-furniture-id]').getAttribute('data-furniture-id'));
   const original=await saved(),wallId=original.levels[0].walls[0].id;
   // Pick an exposed wall segment not occupied by an opening.
   await page.locator('#plan [data-id="'+wallId+'"]').first().click({position:{x:10,y:5}});
   assert.ok(await page.locator('#inspector').isVisible()||await page.locator('#studio-selection-bar').isVisible()||await page.locator('#studio-plan-delete').isVisible());
   await removeSelected(page);
   assert.equal((await saved()).levels[0].walls.length,original.levels[0].walls.length-1);
   await page.locator('#undo').click();assert.deepEqual((await saved()).levels,original.levels);
   await page.locator('[data-view="3d"]:visible').click();await page.locator('#three-canvas canvas').waitFor();
   await properties(page,true);
   assert.equal(await page.locator('#design-title').textContent(),'Project properties');
   assert.equal(await page.locator('#surface-picker,#object-choice').count(),0);
   assert.ok(await page.locator('[id="3d-f-grid"]').isVisible());
   await (await property(page,'[id="3d-f-grid"]')).fill('0.5');await (await property(page,'[id="3d-f-grid"]')).press('Tab');
   assert.equal((await saved()).grid,500);
   await (await property(page,'[id="3d-f-defaultHeight"]')).fill('2.8');await (await property(page,'[id="3d-f-defaultHeight"]')).press('Tab');
   assert.equal((await saved()).defaultHeight,2800);
   await (await property(page,'#design-properties [data-toggle="showGrid"]')).click();
   assert.equal((await saved()).showGrid,false);
   await (await property(page,'#design-inspector [data-unit="imperial"]')).click();
   assert.equal((await saved()).unit,'imperial');
   await page.locator('[data-view="2d"]:visible').click();
   await properties(page);
   assert.equal(await page.locator('#inspector [data-unit="imperial"]').getAttribute('aria-pressed'),'true');
   await (await property(page,'#inspector [data-unit="metric"]')).click();
   await page.locator('[data-view="3d"]:visible').click();
   await page.locator('#three-canvas canvas').waitFor();
   const canvas=page.locator('#three-canvas canvas');
   async function cameraControl(selector){
     await viewControl(page,selector);
   }
   async function selectPoint(x,y,z,top=true){
     if(await page.locator('#design-inspector').isVisible())await dismissProperties(page,true);
     await cameraControl(top?'#three-top':'#three-reset');
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     let position;
     // Floating controls may cover the point at the default zoom; step back.
     for(let attempt=0;attempt<4;attempt++){
      const l=(await saved()).levels[0],{origin}=sceneGeometry(l),rect=await canvas.boundingBox();
      const matrix=new THREE.Matrix4().fromArray(JSON.parse(await page.locator('#three-canvas').getAttribute('data-camera-matrix')));
      const p=new THREE.Vector3((x-origin.x)/1000,y/1000,(z-origin.z)/1000).applyMatrix4(matrix);
      position={x:(p.x+1)*rect.width/2,y:(1-p.y)*rect.height/2};
      if(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.tagName==='CANVAS',[rect.x+position.x,rect.y+position.y]))break;
      await page.locator('#three-minus').click();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     }
     if(mobile)await canvas.tap({position});else await canvas.click({position});
     assert.ok(await page.locator('#design-inspector').isVisible()||await page.locator('#studio-selection-bar').isVisible());await properties(page,true);await page.locator('#design-inspector.open').waitFor();
   }
   f=(await saved()).levels[0].furniture[0];
   await selectPoint(f.x,f.elevation+f.height,f.y);
   assert.equal(await page.locator('#design-title').textContent(),'Double bed');
   await removeSelected(page,true);assert.equal((await saved()).levels[0].furniture.length,0);
   if(await page.locator('#furniture-catalog').getAttribute('aria-expanded')==='false')await page.locator('#furniture-catalog').click();await page.locator('#furniture-search').fill('wall-mounted washbasin');
   await page.locator('[data-product="basin-wall"]').click();if(await page.locator('#catalog-place').isVisible())await page.locator('#catalog-place').click();assert.equal(await page.locator('#design-inspector.open').count(),mobile?1:0);await properties(page,true);await (await property(page,'#furniture-elevation')).focus();await page.locator('#furniture-elevation-slider').waitFor({state:'visible'});
   assert.equal(await page.locator('#furniture-width').count(),1);
   await removeSelected(page,true);assert.equal((await saved()).levels[0].furniture.length,0);
   if(await page.locator('#design-inspector').isVisible())await dismissProperties(page,true);
   // Orbit, pan and zoom don't change the plan or replace the canvas.
   const beforeMotion=await saved(),rect=await canvas.boundingBox();
   await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
   await page.mouse.down();await page.mouse.move(rect.x+rect.width/2+40,rect.y+rect.height/2+25,{steps:10});await page.mouse.up();
   await page.mouse.down({button:'right'});await page.mouse.move(rect.x+rect.width/2+10,rect.y+rect.height/2+10,{steps:10});await page.mouse.up({button:'right'});
   await page.locator('#three-plus').click();await page.locator('#three-minus').click();
   assert.deepEqual(await saved(),beforeMotion);assert.equal(await page.locator('#design-inspector.open').count(),0);
   await selectPoint(2770,3,2250);
   await (await property(page,'[data-material="tile"]')).click();
   let data=await saved();assert.ok(Object.values(data.levels[0].roomFinishes).some(f=>f.material==='tile'));
   await dismissProperties(page,true);
   await selectPoint(1000,2700,0);
   await (await property(page,'[data-material="brick"]')).click();
   await (await property(page,'[data-color="#bf8e78"]')).click();
   data=await saved();assert.equal(data.levels[0].walls[0].finishes.left.color,'#bf8e78');
   await (await property(page,'#wall-side')).selectOption('right');
   await (await property(page,'[data-color="#49677c"]')).click();
   data=await saved();assert.equal(data.levels[0].walls[0].finishes.right.color,'#49677c');
   await (await property(page,'#new-cutout')).click();
   data=await saved();assert.equal(data.levels[0].openings.filter(o=>o.kind==='cutout').length,1);
   await page.locator('#undo').click();assert.equal((await saved()).levels[0].openings.filter(o=>o.kind==='cutout').length,0);
   await historyRedo(page);assert.equal((await saved()).levels[0].openings.filter(o=>o.kind==='cutout').length,1);
   const win=before.levels[0].openings.find(o=>o.kind==='window'&&o.wallId===before.levels[0].walls[2].id);
   const windowWall=before.levels[0].walls[2],wp=M.at(windowWall,win.offset);
   // Automatic cutaway hides foreground walls, so use the visible wall's opening list.
   const selectWindow=async()=>{await selectPoint(wp.x,windowWall.height,wp.y);await (await property(page,'[data-opening="'+win.id+'"]')).click();if(mobile)assert.equal(await page.locator('#design-inspector').getAttribute('data-quick-mode'),'full');};await selectWindow();
   assert.equal(await page.locator('#raise-opening,#lower-opening').count(),0);
   assert.equal(await page.locator('#design-inspector .measurement-settings').isVisible(),false);
   const elev=await property(page,'#opening-sill-slider'),quantum=Number(await elev.getAttribute('data-quantum'));assert.ok(quantum>0);await elev.press('ArrowUp');
   assert.equal((await saved()).levels[0].openings.find(o=>o.id===win.id).sill,win.sill+quantum);
   await page.locator('#undo').click();assert.equal((await saved()).levels[0].openings.find(o=>o.id===win.id).sill,win.sill);
   await historyRedo(page);assert.equal((await saved()).levels[0].openings.find(o=>o.id===win.id).sill,win.sill+quantum);
   await selectWindow();
   await (await property(page,'#opening-sill')).fill('0.5');await (await property(page,'#opening-sill')).press('Tab');assert.equal((await saved()).levels[0].openings.find(o=>o.id===win.id).sill,500);
   await (await property(page,'#opening-width')).fill('1.5');await (await property(page,'#opening-width')).press('Tab');assert.equal((await saved()).levels[0].openings.find(o=>o.id===win.id).width,1500);
   const door=before.levels[0].openings.find(o=>o.kind==='door');
   const dw=before.levels[0].walls.find(w=>w.id===door.wallId),dp=M.at(dw,500);await selectPoint(dp.x,dw.height,dp.y);await (await property(page,'[data-opening="'+door.id+'"]')).click();
   await (await property(page,'#opening-height')).fill('2.2');await (await property(page,'#opening-height')).press('Tab');assert.equal((await saved()).levels[0].openings.find(o=>o.id===door.id).height,2200);
   const col=before.levels[0].columns[0];await selectPoint(col.x+110,col.height,col.y+110);
   await (await property(page,'[data-color="#bf8e78"]')).click();await (await property(page,'[data-material="plaster"]')).click();
   await (await property(page,'#column-width')).fill('0.4');await (await property(page,'#column-width')).press('Tab');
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

