/** Flatten visible source meshes without losing face material assignments.
 * The pinned tracer assigns one group/material per input mesh when merging.
 * Multi-material meshes must therefore be partitioned before BVH generation.
 * Each partition contains exactly the source triangles, in original order.
 */
export function splitTraceMesh(T,source,material=source.material){
 const geometry=source.geometry,created=[],meshes=[];
 const count=geometry.index?.count??geometry.attributes.position.count;
 const start=Math.max(0,geometry.drawRange.start),end=Math.min(count,start+geometry.drawRange.count);
 const ranges=Array.isArray(material)?geometry.groups.map(g=>({...g,material:material[g.materialIndex]})):[{start:0,count,material}];
 const single=!Array.isArray(material)&&start===0&&end===count;
 for(const range of ranges){
   const first=Math.max(start,range.start),last=Math.min(end,range.start+range.count);
   if(last<=first||!range.material||range.material.visible===false)continue;
   let g=geometry;
   if(!single){
     g=new T.BufferGeometry();const remap=new Map(),vertices=[],indices=[];
     for(let i=first;i<last;i++){const old=geometry.index?geometry.index.getX(i):i;
       if(!remap.has(old)){remap.set(old,vertices.length);vertices.push(old);}indices.push(remap.get(old));}
     for(const [name,attr] of Object.entries(geometry.attributes)){
       const data=new Float32Array(vertices.length*attr.itemSize);
       vertices.forEach((v,i)=>{for(let k=0;k<attr.itemSize;k++)data[i*attr.itemSize+k]=attr[["getX","getY","getZ","getW"][k]](v);});
       g.setAttribute(name,new T.BufferAttribute(data,attr.itemSize));
     }
     g.setIndex(indices);created.push(g);
   }
   const mesh=new T.Mesh(g,range.material);mesh.matrix.copy(source.matrixWorld);mesh.matrixAutoUpdate=false;
   mesh.userData={...source.userData,sourceId:source.uuid};meshes.push(mesh);
 }
 return {meshes,created};
}
/** Compare the BVH against the same source meshes used to compose a shot.
 * The check is inexpensive and ignores ambiguous coplanar surface ties.
 * No generated image is considered valid if the acceleration structure has
 * displaced geometry or assigned the wrong material to an unambiguous hit.
 */
export function verifyTraceGeometry(T,scene,camera,generated){
 const {geometry,bvh,materials}=generated,indices=geometry.attributes.materialIndex;
 const caster=new T.Raycaster(),meshes=[];scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 scene.traverseVisible(o=>{if(o.isMesh)meshes.push(o);});
 const originalSides=new Map();
 for(const mesh of meshes){const material=mesh.material;if(!originalSides.has(material)){originalSides.set(material,material.side);material.side=T.DoubleSide;}}
 let checked=0;
 try{
   for(let y=-.8;y<=.81;y+=.4)for(let x=-.8;x<=.81;x+=.4){
     caster.setFromCamera(new T.Vector2(x,y),camera);
     const expected=caster.intersectObjects(meshes,false),actual=bvh.raycastFirst(caster.ray,T.DoubleSide);
     if(!expected.length&&!actual)continue;
     if(!expected.length||!actual)throw Error('Photo geometry validation failed');
     const nearest=expected[0],distance=actual.point.distanceTo(nearest.point);
     const material=materials[indices.getX(actual.face.a)];
     if(distance>.003||!expected.some(i=>i.point.distanceTo(actual.point)<.003&&i.object.material===material))throw Error('Photo geometry validation failed');
     checked++;
   }
 }finally{originalSides.forEach((side,material)=>{material.side=side;});}
 return checked;
}
