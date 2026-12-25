/** Bake real mesh triangles with a depth buffer and studio lighting into offline catalog PNGs.
 * This renderer is intentionally independent of WebGL. It uses exactly the live unit meshes. */
import * as T from 'three';
import {CATALOG} from '../src/domain/furniture.mjs';
import {visualParts,furnitureFinish} from '../src/rendering/furniture-visuals.mjs';
import {createFurnitureGeometries} from '../src/rendering/furniture-geometry.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
const geos=createFurnitureGeometries(T);
const W=288,H=208;
const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function chunk(type,data){const name=Buffer.from(type),b=Buffer.concat([name,data]);let crc=0xffffffff;for(const byte of b)crc=crcTable[(crc^byte)&255]^(crc>>>8);const h=Buffer.alloc(4),tail=Buffer.alloc(4);h.writeUInt32BE(data.length);tail.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([h,b,tail]);}
function png(pixels){const head=Buffer.alloc(13);head.writeUInt32BE(W,0);head.writeUInt32BE(H,4);head[8]=8;head[9]=2;const raw=Buffer.alloc(H*(W*3+1));for(let y=0;y<H;y++)Buffer.from(pixels.subarray(y*W*3,(y+1)*W*3)).copy(raw,y*(W*3+1)+1);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function renderProduct(product){
 const camera=unit([.8,.74,1.15]),right=unit(cross([0,1,0],camera)),up=cross(camera,right),key=unit([-.7,1,.6]),fill=unit([.8,.4,-.6]);
 const tris=[],{width:w,depth:d,height:h}=product;
 for(const p of visualParts(product)){
  const g=geos[p.type],a=g.attributes.position,n=g.attributes.normal,index=g.index;
  const vertices=[];
  for(let i=0;i<a.count;i++){const world=[(a.getX(i)*p.w+p.x)*w,(a.getY(i)*p.h+p.y)*h,(a.getZ(i)*p.d+p.z)*d],normal=unit([n.getX(i)/(p.w*w),n.getY(i)/(p.h*h),n.getZ(i)/(p.d*d)]);vertices.push([dot(world,right),dot(world,up),dot(world,camera),normal]);}
  const finish=furnitureFinish(product,p.role),rgb=finish.color.slice(1).match(/../g).map(x=>parseInt(x,16)),glass=finish.transparent;
  for(let i=0;i<(index?.count??a.count);i+=3){const v=[0,1,2].map(j=>vertices[index?index.getX(i+j):i+j]);tris.push({v,rgb,glass,finish});}
 }
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;for(const t of tris)for(const p of t.v){xmin=Math.min(xmin,p[0]);xmax=Math.max(xmax,p[0]);ymin=Math.min(ymin,p[1]);ymax=Math.max(ymax,p[1]);}const scale=Math.min((W-32)/(xmax-xmin),(H-28)/(ymax-ymin)),cx=(xmin+xmax)/2,cy=(ymin+ymax)/2;
 const pixels=new Uint8Array(W*H*3),depth=new Float32Array(W*H).fill(-Infinity);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let shade=1-.10*Math.exp(-(((x-W/2)/(W*.28))**2+((y-(H/2+(ymax-ymin)*scale/2))/(H*.065))**2));let n=(y/H)*5;const i=(y*W+x)*3;pixels.set([Math.round((244-n)*shade),Math.round((239-n)*shade),Math.round((230-n)*shade)],i);}
 const edge=(a,b,x,y)=>(x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]);
 for(const t of [...tris.filter(t=>!t.glass),...tris.filter(t=>t.glass).sort((a,b)=>a.v.reduce((s,v)=>s+v[2],0)-b.v.reduce((s,v)=>s+v[2],0))]){
  const v=t.v.map(p=>[W/2+(p[0]-cx)*scale,H/2-(p[1]-cy)*scale,p[2],p[3]]),[a,b,c]=v,area=edge(a,b,c[0],c[1]);if(Math.abs(area)<1e-8)continue;
  const xa=Math.max(0,Math.floor(Math.min(...v.map(p=>p[0])))),xb=Math.min(W-1,Math.ceil(Math.max(...v.map(p=>p[0])))),ya=Math.max(0,Math.floor(Math.min(...v.map(p=>p[1])))),yb=Math.min(H-1,Math.ceil(Math.max(...v.map(p=>p[1]))));
  for(let y=ya;y<=yb;y++)for(let x=xa;x<=xb;x++){const u=edge(b,c,x+.5,y+.5)/area,k=edge(c,a,x+.5,y+.5)/area,l=1-u-k;if(Math.min(u,k,l)<-.000001)continue;const z=u*a[2]+k*b[2]+l*c[2],i=y*W+x;if(z<depth[i])continue;
   const normal=unit([0,1,2].map(j=>u*a[3][j]+k*b[3][j]+l*c[3][j])),light=.60+.35*Math.max(0,dot(normal,key))+.15*Math.max(0,dot(normal,fill)),alpha=t.glass?.32:1;
   const grain=t.finish.texture==='weave'?((x+y)%3===0?-.035:.012):t.finish.texture==='woodgrain'?Math.sin(y*.67+Math.sin(x*.15))*.014:t.finish.texture==='brushed'?Math.sin(y*2.7)*.025:0;
   for(let j=0;j<3;j++)pixels[i*3+j]=Math.round(pixels[i*3+j]*(1-alpha)+Math.min(255,t.rgb[j]*(light+grain)+8)*alpha);if(!t.glass)depth[i]=z;
  }
 }
 return png(pixels);
}
const dir=new URL('../public/catalog/',import.meta.url);await mkdir(dir,{recursive:true});
for(const p of CATALOG)await writeFile(new URL(p.id+'.png',dir),renderProduct(p));
console.log('Prepared '+CATALOG.length+' local catalog previews.');

