import {sceneGeometry} from './geometry3d.mjs';
import {detectRooms,wallFinish,floorFinish} from './interior.mjs';
import {materialTexture} from './textures.mjs';

/** Browser-only, lazy-loaded renderer. Coordinates are expressed in metres in Three.js. */
export async function makeViewer(host, {status,onPick}={}) {
  const [THREE,{OrbitControls}]=await Promise.all([import('three'),import('./vendor/OrbitControls.js')]);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#e8eff1');
  const camera=new THREE.PerspectiveCamera(42,1,.01,10000);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.setClearColor(0xe8eff1);
  renderer.domElement.tabIndex=0;
  renderer.domElement.setAttribute('aria-label','Interactive 3D interior editor. Tap a floor or wall to select. Drag to orbit; pinch or scroll to zoom.');
  host.replaceChildren(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=false;
  controls.enablePan=true;
  controls.enableZoom=true;
  controls.maxPolarAngle=Math.PI/2-.025;
  controls.minPolarAngle=.03;
  controls.touches.ONE=THREE.TOUCH.ROTATE;
  controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;
  controls.screenSpacePanning=true;
  controls.rotateSpeed=.75;
  let active=true,modelGroup=new THREE.Group(),last=null,extent=10,aspect=1,pickables=[],dynamic=[],selection=null;
  scene.add(modelGroup,new THREE.HemisphereLight(0xffffff,0x82919a,2.4));
  const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(6,12,8);scene.add(sun);
  const fill=new THREE.DirectionalLight(0xc9e1eb,.75);fill.position.set(-7,5,-4);scene.add(fill);
  const materials={
    wall:new THREE.MeshStandardMaterial({color:0xe9e6db,roughness:.92}),
    column:new THREE.MeshStandardMaterial({color:0x7d9196,roughness:.83}),
    frame:new THREE.MeshStandardMaterial({color:0x41666e,roughness:.7}),
    glass:new THREE.MeshStandardMaterial({color:0x88cbd4,transparent:true,opacity:.32,depthWrite:false,roughness:.28}),
    door:new THREE.MeshStandardMaterial({color:0xa7794c,roughness:.9}),
    base:new THREE.MeshStandardMaterial({color:0xd6d0c0,roughness:1})
  };
  const outline=new THREE.LineBasicMaterial({color:0x657980,transparent:true,opacity:.34});
  function render(){if(!active)return;renderer.render(scene,camera);}
  controls.addEventListener('change',render);
  function resize(){if(!active)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);aspect=w/h;camera.aspect=aspect;camera.updateProjectionMatrix();renderer.setSize(w,h,false);render();}
  const ro=new ResizeObserver(resize);ro.observe(host);
  function clear(){pickables=[];for(const m of dynamic){m.map?.dispose();m.dispose();}dynamic=[];modelGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.isGridHelper){const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>m.dispose());}});scene.remove(modelGroup);modelGroup=new THREE.Group();scene.add(modelGroup);}
  function reset(top=false){
    if(!last)return;
    const halfY=extent*.60,vertical=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),distance=halfY/(vertical*Math.min(1,aspect))*1.12;
    controls.target.set(0,last.height/2000,0);
    const v=top?new THREE.Vector3(0,1,.015):new THREE.Vector3(.92,.9,1.05).normalize();
    camera.position.copy(controls.target).addScaledVector(v,distance);
    camera.near=Math.max(.005,extent/10000);camera.far=Math.max(100,extent*100);
    controls.minDistance=Math.max(.08,extent/100);controls.maxDistance=extent*20;
    camera.updateProjectionMatrix();controls.update();render();
  }
  function finishMaterial(f,wall=false,repeatX=1,repeatY=1){
    const map=materialTexture(THREE,f,wall);if(map)map.repeat.set(repeatX,repeatY);
    const m=new THREE.MeshStandardMaterial({color:map?'#ffffff':f.color,map,roughness:f.material==='satin'?.35:f.material==='marble'?.42:.88,side:wall?THREE.FrontSide:THREE.DoubleSide});
    dynamic.push(m);return m;
  }
  function model(level,{preserveCamera=false}={}){
    clear();last=sceneGeometry(level);const {geometry,bounds:b,origin,height}=last;
    extent=Math.max(2,Math.hypot(b.width,b.height,height)/1000);
    const addBox=(o)=>{
      const geo=new THREE.BoxGeometry(o.width/1000,o.height/1000,o.depth/1000);
      let mat=materials[o.kind]||materials.wall;
      if(o.kind==='wall'){
        const w=level.walls.find(w=>w.id===o.id);
        const left=finishMaterial(wallFinish(w,'left'),true,o.width/1000,o.height/1000),right=finishMaterial(wallFinish(w,'right'),true,o.width/1000,o.height/1000);
        mat=[materials.wall,materials.wall,materials.wall,materials.wall,left,right];
      }
      const mesh=new THREE.Mesh(geo,mat);
      if(o.kind==='wall'){mesh.userData={kind:'wall',id:o.id};pickables.push(mesh);}
      mesh.position.set((o.x-origin.x)/1000,o.y/1000,(o.z-origin.z)/1000);mesh.rotation.y=o.rotation;
      if(o.kind!=='glass'&&o.kind!=='base'){
        const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geo),outline);mesh.add(edges);
      }
      modelGroup.add(mesh);
    };
    if(geometry.length){
      addBox({kind:'base',x:origin.x,z:origin.z,y:-85,width:b.width+300,height:130,depth:b.height+300,rotation:0});
      for(const room of detectRooms(level)){
        const finish=floorFinish(level,room.id);
        const shape=new THREE.Shape(room.points.map(p=>new THREE.Vector2((p.x-origin.x)/1000,-(p.y-origin.z)/1000)));
        const geo=new THREE.ShapeGeometry(shape),pos=geo.attributes.position,uv=geo.attributes.uv,rad=finish.rotation*Math.PI/180,scale=finish.scale/1000;
        for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=-pos.getY(i);uv.setXY(i,(x*Math.cos(rad)+y*Math.sin(rad))/scale,(-x*Math.sin(rad)+y*Math.cos(rad))/scale);}
        const mesh=new THREE.Mesh(geo,finishMaterial(finish));mesh.rotation.x=-Math.PI/2;mesh.position.y=.003;mesh.userData={kind:'floor',id:room.id};pickables.push(mesh);modelGroup.add(mesh);
      }
      geometry.forEach(addBox);
    }
    // Reference grid, not a calculated floor polygon.
    const grid=new THREE.GridHelper(Math.max(4,Math.ceil(extent*1.6)),Math.min(40,Math.max(4,Math.ceil(extent*1.6))),0x80969c,0xb7c5c8);
    grid.position.y=-.14;modelGroup.add(grid);
    resize();if(!preserveCamera)reset();highlight(selection);status?.(geometry.length?'Tap a floor or wall to edit finishes':'No walls or columns yet · return to 2D to begin');
  }
  function highlight(sel){
    selection=sel;for(const mesh of pickables){const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      if(mesh.userData.kind==='wall'){for(let i=4;i<6;i++)mats[i].emissive.set(sel?.kind==='wall'&&sel.id===mesh.userData.id&&sel.side===(i===4?'left':'right')?0x123b35:0x000000);}
      else mats[0].emissive.set(sel?.kind==='floor'&&sel.id===mesh.userData.id?0x173c30:0x000000);
    }render();
  }
  const ray=new THREE.Raycaster(),pointers=new Set();let tap=null;
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',e=>{pointers.add(e.pointerId);if(pointers.size===1&&e.button===0)tap={id:e.pointerId,x:e.clientX,y:e.clientY};else tap=null;});
  canvas.addEventListener('pointermove',e=>{if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8)tap=null;});
  canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);tap=null;});
  canvas.addEventListener('pointerup',e=>{
    pointers.delete(e.pointerId);if(!active||!tap||tap.id!==e.pointerId)return;tap=null;
    const rect=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);
    const hit=ray.intersectObjects(pickables,false)[0];if(!hit)return;
    const data=hit.object.userData;onPick?.({...data,side:data.kind==='wall'?(hit.face?.normal.z<0?'right':'left'):undefined});
  });
  function zoom(factor){const offset=camera.position.clone().sub(controls.target);const d=THREE.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance);camera.position.copy(controls.target).add(offset.setLength(d));controls.update();render();}
  function key(e){if(!active)return;if(e.key==='+'||e.key==='='){e.preventDefault();zoom(.82);}else if(e.key==='-'){e.preventDefault();zoom(1.22);}else if(e.key==='Home'){e.preventDefault();reset();}}
  renderer.domElement.addEventListener('keydown',key);controls.listenToKeyEvents(renderer.domElement);
  function show(){active=true;controls.enabled=true;resize();render();}
  function hide(){active=false;controls.enabled=false;}
  function dispose(){active=false;ro.disconnect();controls.dispose();renderer.domElement.removeEventListener('keydown',key);clear();Object.values(materials).forEach(m=>m.dispose());outline.dispose();renderer.dispose();host.replaceChildren();}
  return {model,reset,zoom,show,hide,dispose,highlight};
}
