import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),vendor=new URL('src/vendor/',root);
await mkdir(vendor,{recursive:true});
await mkdir(new URL('loaders/',vendor),{recursive:true});await mkdir(new URL('utils/',vendor),{recursive:true});
for(const [source,dest] of [
  ['node_modules/three/build/three.module.min.js','three.module.js'],
  ['node_modules/three/examples/jsm/controls/OrbitControls.js','OrbitControls.js'],
  ['node_modules/three/examples/jsm/loaders/GLTFLoader.js','loaders/GLTFLoader.js'],
  ['node_modules/three/examples/jsm/loaders/RGBELoader.js','loaders/RGBELoader.js'],
  ['node_modules/three/examples/jsm/utils/BufferGeometryUtils.js','utils/BufferGeometryUtils.js'],
  ['node_modules/three/LICENSE','THREE-LICENSE.txt']
]) await copyFile(new URL(source,root),new URL(dest,vendor));
// Photo Studio alone imports these optional postprocessing modules.
for(const [dir,files] of Object.entries({postprocessing:['EffectComposer','GTAOPass','RenderPass','OutputPass','ShaderPass','MaskPass','Pass'],shaders:['CopyShader','GTAOShader','PoissonDenoiseShader','OutputShader'],math:['SimplexNoise']})){
 await mkdir(new URL(dir+'/',vendor),{recursive:true});
 for(const file of files)await copyFile(new URL('node_modules/three/examples/jsm/'+dir+'/'+file+'.js',root),new URL(dir+'/'+file+'.js',vendor));
}
console.log('Prepared local Three.js and OrbitControls assets.');

for(const [source,dest] of [
 ['node_modules/three-gpu-pathtracer/build/index.module.js','photo-pathtracer.js'],
 ['node_modules/three-gpu-pathtracer/LICENSE','PHOTO-PATHTRACER-LICENSE.txt'],
 ['node_modules/three-mesh-bvh/build/index.module.js','photo-bvh.js'],
 ['node_modules/three-mesh-bvh/LICENSE','PHOTO-BVH-LICENSE.txt']
]) await copyFile(new URL(source,root),new URL(dest,vendor));

// Expose disposal of the pinned library's internal texture-array render targets.
const tracerFile=new URL('photo-pathtracer.js',vendor);
const tracerSource=await readFile(tracerFile,'utf8');
const marker='this.texture.setTextures = ( ...args ) => {';
if(tracerSource.split(marker).length!==2)throw new Error('Review path tracer texture target lifecycle after upgrade');
await writeFile(tracerFile,tracerSource.replace(marker,'this.texture.disposeTarget = () => this.dispose();\n\t\t'+marker));


// Preserve third-party license notices alongside the bundled distribution.
const licenses=new URL("public/vendor-licenses/",root);
await mkdir(licenses,{recursive:true});
for(const name of ["THREE-LICENSE.txt","PHOTO-PATHTRACER-LICENSE.txt","PHOTO-BVH-LICENSE.txt"]) await copyFile(new URL(name,vendor),new URL(name,licenses));
