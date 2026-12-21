import test from 'node:test';
import assert from 'node:assert/strict';
import {furnishedSample,blank} from '../dist/model.mjs';
import {detectRooms,containsPoint} from '../dist/interior.mjs';
import {renderViews,overviewView,imageName,RENDER_QUALITIES,LIGHT_SCENARIOS} from '../dist/render-plan.mjs';
import {makeRenderZip,crc32} from '../dist/render-zip.mjs';

test('100 m² example has an overview and two safe interior cameras per room',()=>{
 const p=furnishedSample(),level=p.levels[0],before=JSON.stringify(p),rooms=detectRooms(level),views=renderViews(level,{scope:'all'});
 assert.equal(views.length,17);assert.equal(views[0].kind,'overview');assert.equal(views[0].cutaway,true);
 for(const r of rooms){
  const pair=views.filter(v=>v.roomId===r.id);assert.equal(pair.length,2);
  for(const v of pair){assert.ok(containsPoint(r.points,{x:v.position[0],y:v.position[2]}));assert.ok(containsPoint(r.points,{x:v.target[0],y:v.target[2]}));assert.ok(v.position[1]>0&&v.position[1]<2700);assert.equal(v.cutaway,false);}
  assert.notDeepEqual(pair[0].position,pair[1].position);
 }
 assert.equal(JSON.stringify(p),before);assert.equal(new Set(views.map((v,i)=>imageName(p.name,v,i,'day'))).size,17);
});
test('current camera retains world coordinates; overview finite even for empty project',()=>{
 const level=blank().levels[0],current={position:[1000,9000,2000],target:[0,0,0],fov:42,cutaway:false};
 assert.deepEqual(renderViews(level,{scope:'current',current}),[{...current,name:'Current camera',kind:'current'}]);
 assert.ok(overviewView(level).position.every(Number.isFinite));
 assert.deepEqual(renderViews(level,{scope:'room',roomId:'missing'}),[]);
 assert.deepEqual(Object.values(RENDER_QUALITIES).map(q=>[q.width,q.height]),[[1280,720],[1920,1080],[2560,1440],[3840,2160]]);
 assert.deepEqual(Object.keys(LIGHT_SCENARIOS),['day','evening','night']);
});
test('ZIP exports valid local records, CRCs, and central directory',async()=>{
 const data=new TextEncoder().encode('123456789');assert.equal(crc32(data),0xcbf43926);
 const files=[{name:'room-01.png',blob:new Blob([data])},{name:'room-02.png',blob:new Blob([new Uint8Array([137,80,78,71])])}];
 const zip=await makeRenderZip(files),bytes=new Uint8Array(await zip.arrayBuffer()),d=new DataView(bytes.buffer);
 const u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true);let offset=0;
 for(const f of files){assert.equal(u32(offset),0x04034b50);const size=u32(offset+18),len=u16(offset+26);assert.equal(new TextDecoder().decode(bytes.slice(offset+30,offset+30+len)),f.name);const payload=bytes.slice(offset+30+len,offset+30+len+size);assert.equal(crc32(payload),u32(offset+14));assert.deepEqual(payload,new Uint8Array(await f.blob.arrayBuffer()));offset+=30+len+size;}
 assert.equal(u32(offset),0x02014b50);assert.equal(u32(bytes.length-22),0x06054b50);assert.equal(u16(bytes.length-12),2);assert.equal(u32(bytes.length-6),offset);
});

test('render studio is launched from the shared Project menu, not the workspace',async()=>{
 const {readFile}=await import('node:fs/promises');
 const [html,app,css]=await Promise.all(['index.html','app.mjs','style.css'].map(p=>readFile(new URL('../dist/'+p,import.meta.url),'utf8')));
 assert.doesNotMatch(html,/id="render-btn"/);
 assert.doesNotMatch(app,/#render-btn/);
 assert.match(app,/option\('project-render','Render images'/);
 assert.match(app,/\$\('#project-render'\)\.onclick=openRender/);
 assert.match(css,/#app\.is-3d #project-btn\{display:flex!important\}/);
});
