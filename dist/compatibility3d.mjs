/** Low-resource, CPU-drawn 3D fallback. Uses the same scene, camera and
 * raycasting as the interactive editor; never opens a WebGL context. */
export function editorGraphics({mobile=false,ratio=1,width=1,height=1}={}){
 const maxPixels=mobile?750000:2200000;
 return {antialias:!mobile,powerPreference:mobile?'low-power':'default',
  ratio:Math.min(Math.max(1,ratio),mobile?1:2,Math.sqrt(maxPixels/Math.max(1,width*height)))};
}
export function createCompatibilityRenderer(T,canvas=document.createElement('canvas')){
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Canvas 2D is unavailable');
 const vp=new T.Matrix4(),mvp=new T.Matrix4(),normalMatrix=new T.Matrix3(),v=new T.Vector4(),n=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3();
 const light=new T.Vector3(.35,.85,.4).normalize(),cache=new WeakMap(),shade=new T.Color(),box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(.5,8,5),cylinder=new T.CylinderGeometry(.5,.5,1,10);
 let background='#f6f2ec',ratio=1;
 function triangles(g){
  if(cache.has(g))return cache.get(g);
  const pos=g.attributes.position,index=g.index,groups=g.groups.length?g.groups:[{start:0,count:index?.count??pos.count,materialIndex:0}],faces=[];
  for(const group of groups)for(let i=group.start;i+2<group.start+group.count;i+=3){
   const ps=[i,i+1,i+2].map(j=>{const k=index?index.getX(j):j;return [pos.getX(k),pos.getY(k),pos.getZ(k)];});
   faces.push({ps,materialIndex:group.materialIndex});
  }
  cache.set(g,faces);return faces;
 }
 function project(p,m,w,h){
  v.set(p[0],p[1],p[2],1).applyMatrix4(m);
  if(v.w<=.0001)return null;
  return [(v.x/v.w+1)*w/2,(1-v.y/v.w)*h/2,v.z/v.w];
 }
 function render(scene,camera){
  const w=canvas.width,h=canvas.height;if(!w||!h)return;
  ctx.globalAlpha=1;ctx.fillStyle=scene.background?.isColor?'#'+scene.background.getHexString():background;ctx.fillRect(0,0,w,h);
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const items=[],lines=[];
  scene.traverseVisible(o=>{
   if(!o.geometry||(!o.isMesh&&!o.isLine))return;
   if(o.isGridHelper)return;
   mvp.multiplyMatrices(vp,o.matrixWorld);
   if(o.isLine){
    const p=o.geometry.attributes.position,step=o.isLineSegments?2:1,segments=[];
    for(let i=0;i<p.count-(o.isLineLoop?0:1);i+=step){const j=(i+1)%p.count,x=project([p.getX(i),p.getY(i),p.getZ(i)],mvp,w,h),y=project([p.getX(j),p.getY(j),p.getZ(j)],mvp,w,h);if(x&&y)segments.push([x,y]);}
    lines.push({segments,color:'#'+o.material.color.getHexString()});return;
   }
   let g=o.geometry;
   // Furniture primitives retain their placement, scale and color; lower-poly
   // silhouettes avoid processing hundreds of thousands of triangles on phones.
   if(o.userData.kind==='furniture'&&(g.index?.count??g.attributes.position.count)>150){
    g=g.type==='SphereGeometry'?sphere:g.type==='CylinderGeometry'?cylinder:g.type==='BoxGeometry'?box:g.type==='TubeGeometry'?box:sphere;
   }
   normalMatrix.getNormalMatrix(o.matrixWorld);
   for(const f of triangles(g)){
    const mat=Array.isArray(o.material)?o.material[f.materialIndex]:o.material;
    if(!mat||mat.visible===false||mat.opacity<.01)continue;
    const p=f.ps.map(x=>project(x,mvp,w,h));if(p.some(x=>!x))continue;
    if(p.every(x=>x[2]<-1)||p.every(x=>x[2]>1)||p.every(x=>x[0]<0)||p.every(x=>x[0]>w)||p.every(x=>x[1]<0)||p.every(x=>x[1]>h))continue;
    const cross=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]);
    if(Math.abs(cross)<.01||mat.side===T.FrontSide&&cross>0||mat.side===T.BackSide&&cross<0)continue;
    a.fromArray(f.ps[0]);b.fromArray(f.ps[1]);c.fromArray(f.ps[2]);n.crossVectors(ab.subVectors(b,a),ac.subVectors(c,a)).applyMatrix3(normalMatrix).normalize();
    const intensity=.68+.32*Math.abs(n.dot(light));shade.set(mat.userData.previewColor||mat.userData.renderFinish?.color||mat.color||'#c8beb0').multiplyScalar(intensity);
    if(mat.emissive)shade.add(mat.emissive);
    items.push({p,z:(p[0][2]+p[1][2]+p[2][2])/3,color:'#'+shade.getHexString(),alpha:mat.transparent?mat.opacity:1});
   }
  });
  items.sort((a,b)=>b.z-a.z);
  for(const {p,color,alpha} of items){ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);ctx.lineTo(p[1][0],p[1][1]);ctx.lineTo(p[2][0],p[2][1]);ctx.closePath();ctx.fill();if(alpha===1){ctx.strokeStyle=color;ctx.lineWidth=.6;ctx.stroke();}}
  ctx.globalAlpha=1;ctx.lineWidth=2;
  for(const {segments,color} of lines){ctx.strokeStyle=color;ctx.beginPath();for(const [a,b] of segments){ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);}ctx.stroke();}
  return items.length;
 }
 return {domElement:canvas,compatibility:true,setClearColor:color=>{background='#'+new T.Color(color).getHexString();},setPixelRatio:r=>{ratio=r;},setSize(w,h){canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));},render,dispose(){box.dispose();sphere.dispose();cylinder.dispose();canvas.width=canvas.height=1;}};
}
