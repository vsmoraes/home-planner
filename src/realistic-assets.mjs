import {REALISTIC_ASSETS} from './asset-manifest.mjs';
import {MATERIAL_PROFILES} from './furniture-visuals.mjs';
const local=file=>new URL('./assets/'+file,document.baseURI).href;
export const assetFor=id=>REALISTIC_ASSETS.models[id]||null;
export const assetPreview=id=>assetFor(id)?.preview?'./assets/'+assetFor(id).preview:null;
export function qualityProfile({coarse=false,memory=8,cores=8,dpr=1}={}){
 const low=coarse&&(memory<=3||cores<=4);
 return {name:low?'economy':coarse?'mobile':'desktop',textureSize:low?384:coarse?512:1024,shadows:!low,shadowSize:coarse?1024:2048,pixelRatio:Math.min(dpr,low?1:coarse?1.5:2),physical:!low,concurrency:coarse?2:3};
}
/** Normalize geometry to the saved object's original millimetre envelope.
 * The product's physical dimensions, rotation and collision model remain canonical. */
export function normalizeAsset(T,root,rotation=0){
 root.rotation.y+=rotation*Math.PI/180;root.updateMatrixWorld(true);
 const b=new T.Box3().setFromObject(root),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>1e-5))throw Error('Invalid asset bounds');
 const holder=new T.Group();holder.add(root);root.position.sub(new T.Vector3(center.x,b.min.y,center.z));holder.scale.set(1/size.x,1/size.y,1/size.z);holder.updateMatrixWorld(true);
 return holder;
}
function texturesOf(root){const textures=new Set();root.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])for(const v of Object.values(m))if(v?.isTexture)textures.add(v);});return textures;}
function disposeRoot(root){const geos=new Set(),mats=new Set();root.traverse(o=>{if(o.isMesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});for(const t of texturesOf(root))t.dispose();for(const m of mats)m.dispose();for(const g of geos)g.dispose();}
function capTexture(texture,limit){
 const source=texture.image;if(!source||!source.width||!source.height||Math.max(source.width,source.height)<=limit||typeof document==='undefined')return;
 const canvas=document.createElement('canvas'),s=limit/Math.max(source.width,source.height);canvas.width=Math.max(1,Math.round(source.width*s));canvas.height=Math.max(1,Math.round(source.height*s));const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.drawImage(source,0,0,canvas.width,canvas.height);texture.image=canvas;texture.needsUpdate=true;
}
/** Shared assets, bounded concurrent loading. Originals remain visible while
 * local GLBs load; missing or invalid assets never prevent editing. */
export function createAssetLibrary(T,{quality,onReady,load=null}={}){
 const cache=new Map(),queue=[];let running=0,stopped=false,loaderPromise;
 const loader=()=>loaderPromise??=import('./vendor/loaders/GLTFLoader.js').then(({GLTFLoader})=>new GLTFLoader());
 function pump(){
  while(!stopped&&running<(quality?.concurrency||2)&&queue.length){
   const task=queue.shift();running++;
   Promise.resolve().then(async()=>{
    const result=await (load?load(task.spec):loader().then(l=>l.loadAsync(local(task.spec.file))));
    const root=result.scene||result;try{
     for(const tex of texturesOf(root))capTexture(tex,quality?.textureSize||512);
     // No lights or cameras from vendor assets can change the editor scene.
     const extras=[];root.traverse(n=>{if(n.isLight||n.isCamera)extras.push(n);});extras.forEach(n=>n.removeFromParent());
     const normalized=normalizeAsset(T,root,task.spec.rotation||0);
     if(stopped){disposeRoot(normalized);return null;}
     task.entry.root=normalized;return normalized;
    }catch(error){disposeRoot(root);throw error;}
   }).then(root=>{task.resolve(root);if(root)onReady?.(task.spec.file);},()=>{task.entry.failed=true;task.resolve(null);}).finally(()=>{running--;pump();});
  }
 }
 function request(product){
  const spec=assetFor(product.id);if(!spec||stopped)return Promise.resolve(null);
  if(cache.has(spec.file))return cache.get(spec.file).promise;
  let resolve;const promise=new Promise(r=>resolve=r),entry={promise,root:null,failed:false};
  cache.set(spec.file,entry);queue.push({spec,entry,resolve});pump();return promise;
 }
 function peek(product){const spec=assetFor(product.id);return spec?cache.get(spec.file)?.root||null:null;}
 function instance(product,o){
  const original=peek(product);if(!original)return null;
  const root=original.clone(true),materials=[],meshes=[],baseline=new T.Color(product.color),custom=new T.Color(o.color),profile=MATERIAL_PROFILES[o.material]||MATERIAL_PROFILES.paint;
  const ratio=new T.Color(Math.min(2,custom.r/Math.max(.06,baseline.r)),Math.min(2,custom.g/Math.max(.06,baseline.g)),Math.min(2,custom.b/Math.max(.06,baseline.b)));
  root.traverse(n=>{if(!n.isMesh)return;
   const apply=m=>{const mat=m.clone();if(mat.color)mat.color.multiply(ratio);if(o.material!==product.material){if('roughness' in mat)mat.roughness=profile.roughness;if('metalness' in mat)mat.metalness=profile.metalness;}
    mat.userData.baseEmissive=mat.emissive?.getHex()||0;mat.userData.imported=true;materials.push(mat);return mat;};
   n.material=Array.isArray(n.material)?n.material.map(apply):apply(n.material);n.userData={kind:'furniture',id:o.id};n.castShadow=!(Array.isArray(n.material)?n.material:[n.material]).some(m=>m.transparent);n.receiveShadow=true;meshes.push(n);
  });
  return {root,materials,meshes};
 }
 return {request,peek,instance,dispose(){stopped=true;for(const t of queue)t.resolve(null);queue.length=0;for(const e of cache.values())if(e.root)disposeRoot(e.root);cache.clear();}};
}
/** Lazily attach photographed detail maps, retaining the user-selected tint.
 * Each material owns its texture clones; shared images are disposed once. */
export function createDetailLibrary(T,{quality,onReady}={}){
 const cache=new Map(),loader=new T.TextureLoader();let stopped=false;
 function get(key){
  if(cache.has(key))return cache.get(key);
  const spec=REALISTIC_ASSETS.materials[key];if(!spec)return null;
  const result=Promise.all(['albedo','normal','roughness'].map(async role=>{
   if(!spec[role])return [role,null];try{const t=await loader.loadAsync(local(spec[role]));if(stopped){t.dispose();return [role,null];}capTexture(t,quality?.textureSize||512);t.colorSpace=role==='albedo'?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return [role,t];}catch{return [role,null];}
  })).then(p=>Object.fromEntries(p));cache.set(key,result);return result;
 }
 function apply(material,key,color,repeat=[1,1],disposeOld=false){
  const promise=get(key);if(!promise)return;
  let alive=true,owned=[];material.addEventListener('dispose',()=>{alive=false;owned.forEach(t=>t.dispose());owned=[];});
  promise.then(maps=>{if(!alive||stopped)return;
   for(const [role,field] of [['albedo','map'],['normal','normalMap'],['roughness','roughnessMap']]){
    if(!maps[role])continue;const t=maps[role].clone();t.repeat.set(...repeat);t.needsUpdate=true;owned.push(t);
    if(field==='map'){if(disposeOld)material.map?.dispose();material.color.set(color);}
    material[field]=t;
   }
   if(material.normalMap)material.normalScale.set(key==='plaster'?.18:.55,key==='plaster'?.18:.55);
   material.needsUpdate=true;onReady?.();
  }).catch(()=>{});
 }
 return {apply,ready:()=>Promise.all([...cache.values()]),dispose(){stopped=true;for(const p of cache.values())p.then(m=>Object.values(m).forEach(t=>t?.dispose()));cache.clear();}};
}

