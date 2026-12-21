/** Flatten visible render geometry into an indexed BVH. Each triangle uses seven
 * RGBA texels: world vertices, transformed vertex normals, UVs and material ID.
 * No duplication or mutation of the interactive editor's GPU resources. */
export const TRI_STRIDE=28;
const LIMIT=240000;
export function buildBVH(tris,stride=TRI_STRIDE){
 const count=tris.length/stride,order=Array.from({length:count},(_,i)=>i),centers=new Float32Array(count*3),bounds=new Float32Array(count*6);
 for(let i=0;i<count;i++)for(let a=0;a<3;a++){
  const p=tris[i*stride+a],q=tris[i*stride+4+a],r=tris[i*stride+8+a];
  centers[i*3+a]=(p+q+r)/3;bounds[i*6+a]=Math.min(p,q,r);bounds[i*6+a+3]=Math.max(p,q,r);
 }
 const nodes=[];
 function node(start,end){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],cmin=[Infinity,Infinity,Infinity],cmax=[-Infinity,-Infinity,-Infinity];
  for(let i=start;i<end;i++){const j=order[i];for(let a=0;a<3;a++){min[a]=Math.min(min[a],bounds[j*6+a]);max[a]=Math.max(max[a],bounds[j*6+a+3]);cmin[a]=Math.min(cmin[a],centers[j*3+a]);cmax[a]=Math.max(cmax[a],centers[j*3+a]);}}
  const index=nodes.length/8;nodes.push(...min,0,...max,0);
  if(end-start<=6){nodes[index*8+3]=-start-1;nodes[index*8+7]=end-start;return index;}
  let axis=0;for(let a=1;a<3;a++)if(cmax[a]-cmin[a]>cmax[axis]-cmin[axis])axis=a;
  const sorted=order.slice(start,end).sort((a,b)=>centers[a*3+axis]-centers[b*3+axis]);for(let i=0;i<sorted.length;i++)order[start+i]=sorted[i];
  const mid=(start+end)>>1;nodes[index*8+3]=node(start,mid);nodes[index*8+7]=node(mid,end);return index;
 }
 if(!count)return {nodes:new Float32Array(8),triangles:tris,count:0};
 node(0,count);const out=new Float32Array(tris.length);for(let i=0;i<count;i++)out.set(tris.subarray(order[i]*stride,(order[i]+1)*stride),i*stride);
 return {nodes:Float32Array.from(nodes),triangles:out,count};
}
export function flattenScene(T,scene,{limit=LIMIT}={}){
 scene.updateMatrixWorld(true);const meshes=[];let n=0;scene.traverseVisible(o=>{if(o.isMesh&&o.geometry?.attributes.position&&!o.userData.proxy&&!o.userData.rasterOnly){const g=o.geometry,c=Math.floor((g.index?.count||g.attributes.position.count)/3);n+=c;meshes.push(o);}});
 if(n>limit)throw Error('Scene exceeds the safe path-tracing geometry budget. Enhanced rendering will be used.');
 const tris=new Float32Array(n*TRI_STRIDE),materials=[],byMaterial=new Map();let cursor=0;
 const p=new T.Vector3(),normal=new T.Vector3(),mat3=new T.Matrix3(),uv=new T.Vector2(),face=new T.Vector3(),pa=new T.Vector3(),pb=new T.Vector3();
 function id(m){if(!byMaterial.has(m)){byMaterial.set(m,materials.length);materials.push(m);}return byMaterial.get(m);}
 for(const o of meshes){
  const g=o.geometry,idx=g.index,position=g.attributes.position,norm=g.attributes.normal,tex=g.attributes.uv,count=idx?.count||position.count;
  mat3.getNormalMatrix(o.matrixWorld);
  const groups=Array.isArray(o.material)?g.groups:[{start:0,count,materialIndex:0}];
  for(const group of groups){
   const mat=Array.isArray(o.material)?o.material[group.materialIndex]:o.material;if(!mat||mat.visible===false)continue;const mid=id(mat);
   for(let j=group.start;j+2<Math.min(count,group.start+group.count);j+=3){
    const base=cursor*TRI_STRIDE,inds=[0,1,2].map(k=>idx?idx.getX(j+k):j+k),uvs=[];
    for(let k=0;k<3;k++){
     p.fromBufferAttribute(position,inds[k]).applyMatrix4(o.matrixWorld);tris.set([p.x,p.y,p.z],base+k*4);
     if(norm)normal.fromBufferAttribute(norm,inds[k]).applyMatrix3(mat3).normalize();else normal.set(0,0,0);
     tris.set([normal.x,normal.y,normal.z],base+12+k*4);uvs.push(tex?uv.fromBufferAttribute(tex,inds[k]).toArray():[0,0]);
    }
    if(!norm){pa.fromArray(tris,base+4).sub(p.fromArray(tris,base));pb.fromArray(tris,base+8).sub(p);face.crossVectors(pa,pb).normalize();for(let k=0;k<3;k++)tris.set(face.toArray(),base+12+k*4);}
    tris[base+3]=mid;tris[base+7]=uvs[0][0];tris[base+11]=uvs[0][1];tris[base+15]=uvs[1][0];tris[base+19]=uvs[1][1];tris[base+23]=uvs[2][0];tris[base+24]=uvs[2][1];cursor++;
   }
  }
 }
 return {...buildBVH(tris.subarray(0,cursor*TRI_STRIDE)),materials};
}
