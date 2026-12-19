import {mkdir,copyFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),vendor=new URL('dist/vendor/',root);
await mkdir(vendor,{recursive:true});
for(const [source,dest] of [
  ['node_modules/three/build/three.module.min.js','three.module.js'],
  ['node_modules/three/examples/jsm/controls/OrbitControls.js','OrbitControls.js'],
  ['node_modules/three/LICENSE','THREE-LICENSE.txt']
]) await copyFile(new URL(source,root),new URL(dest,vendor));
console.log('Prepared local Three.js and OrbitControls assets.');
