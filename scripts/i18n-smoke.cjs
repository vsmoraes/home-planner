/** Run after npm run build with Playwright and a Chromium executable available. */
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=18773,server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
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
  await click('#inspector-toggle');
  await page.locator('#inspector [data-language]').selectOption('es');
  await page.waitForFunction(()=>document.documentElement.lang==='es'&&document.querySelector('#inspector-title').textContent==='Propiedades del proyecto');
  assert.equal(await page.locator('[data-tool="wall"] span').first().textContent(),'Pared');
  assert.equal(await page.locator('#inspector [data-unit="metric"]').textContent(),'Métrico');
  assert.equal(JSON.stringify(await saved()),JSON.stringify(before));
  await click('#close-inspector');
  await click('[data-view="3d"]:visible');await page.locator('#three-canvas canvas').waitFor({timeout:60000});
  await click('#furniture-catalog');
  await page.locator('#furniture-search').fill('silla de comedor');
  await page.locator('[data-product="dining-chair"]').waitFor({state:'visible'});
  assert.equal(await page.locator('[data-product="dining-chair"] strong').textContent(),'Silla de comedor');
  await click('#catalog-close');
  await click('#three-properties');
  await page.locator('#design-inspector [data-language]').selectOption('pt-BR');
  await page.waitForFunction(()=>document.documentElement.lang==='pt-BR'&&document.querySelector('#design-title').textContent==='Propriedades do projeto');
  assert.equal(await page.locator('#furniture-catalog span').last().textContent(),'Adicionar objetos');
  await click('#design-close');
  await click('#precision-toggle');
  assert.equal(await page.locator('#precision-multi').textContent(),'Seleção múltipla');
  await click('#precision-close');
  await click('#furniture-catalog');
  await page.locator('#furniture-search').fill('geladeira');
  await page.locator('[data-product="fridge"]').waitFor({state:'visible'});
  assert.equal(await page.locator('[data-product="fridge"] strong').textContent(),'Geladeira');
  await click('#catalog-close');
  assert.equal(JSON.stringify(await saved()),JSON.stringify(before));
  await page.reload();await page.waitForFunction(()=>document.documentElement.lang==='pt-BR');
  await page.locator('#three-canvas canvas').waitFor({timeout:60000});
  await click('#three-properties');
  await page.locator('#design-inspector [data-language]').selectOption('en');
  await page.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#design-title').textContent==='Project properties');
  assert.equal(await page.locator('#furniture-catalog span').last().textContent(),'Add objects');
  assert.deepEqual(errors,[]);console.log('PASS 2D/3D Spanish, Portuguese, English, catalog search and persistence',viewport);await page.close();
 }
}finally{await browser?.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});
