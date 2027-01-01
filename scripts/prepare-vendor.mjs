import {mkdir,copyFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),vendor=new URL('src/vendor/',root);
await mkdir(vendor,{recursive:true});
await mkdir(new URL('loaders/',vendor),{recursive:true});await mkdir(new URL('utils/',vendor),{recursive:true});
for(const [source,dest] of [
  ['node_modules/three/build/three.module.min.js','three.module.js'],
  ['node_modules/three/examples/jsm/controls/OrbitControls.js','OrbitControls.js'],
  ['node_modules/three/examples/jsm/loaders/GLTFLoader.js','loaders/GLTFLoader.js'],
  ['node_modules/three/examples/jsm/loaders/RGBELoader.js','loaders/RGBELoader.js'],
  ['node_modules/three/examples/jsm/utils/BufferGeometryUtils.js','utils/BufferGeometryUtils.js'],
  ['node_modules/three/examples/jsm/libs/meshopt_decoder.module.js','loaders/meshopt_decoder.module.js'],
  ['node_modules/three/LICENSE','THREE-LICENSE.txt']
]) await copyFile(new URL(source,root),new URL(dest,vendor));
const licenses=new URL('public/vendor-licenses/',root);
await mkdir(licenses,{recursive:true});
await copyFile(new URL('THREE-LICENSE.txt',vendor),new URL('THREE-LICENSE.txt',licenses));
console.log('Prepared local Three.js and OrbitControls assets.');
