import {mkdir,copyFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),vendor=new URL('dist/vendor/',root);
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
