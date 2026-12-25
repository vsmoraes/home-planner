import * as T from 'three';
import {GLTFLoader} from '../../src/vendor/loaders/GLTFLoader.js';
import {objects,boxes,camera,target,measure} from './scene.mjs';
import {normalizeAsset} from '../../src/rendering/realistic-assets.mjs';
const canvas=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas,antialias:true});r.setSize(800,600);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.ACESFilmicToneMapping;
const s=new T.Scene();s.background=new T.Color('#eee9df');const c=new T.PerspectiveCamera(42,4/3,.1,100);c.position.set(...camera);c.lookAt(...target);
s.add(new T.HemisphereLight(0xfff8ee,0x92816f,1.35));const sun=new T.DirectionalLight(0xfff1db,2.25);sun.position.set(5,9,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);s.add(sun);
for(const b of boxes){const m=new T.Mesh(new T.BoxGeometry(...b.size),new T.MeshStandardMaterial({color:b.color,roughness:.88}));m.position.set(...b.at);m.castShadow=true;m.receiveShadow=true;s.add(m);}
const loader=new GLTFLoader();for(const o of objects){const a=normalizeAsset(T,(await loader.loadAsync('../assets/'+o.file)).scene),g=new T.Group();g.add(a);g.scale.set(...o.size);g.position.set(...o.at);g.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});s.add(g);}
window.result=await measure(i=>{c.position.x=camera[0]+Math.sin(i/30)*.3;c.lookAt(...target);r.render(s,c);},()=>r.getContext().finish());

