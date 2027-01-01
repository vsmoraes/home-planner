import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as M from '../src/domain/model.mjs';
import * as F from '../src/domain/furniture.mjs';
import {furnitureLayer} from '../src/rendering/furniture-view.mjs';
import {sceneKey} from '../src/rendering/surfaces.mjs';
import {sceneGeometry} from '../src/domain/geometry3d.mjs';
import {detectRooms} from '../src/domain/interior.mjs';
const make=(id,x=0,y=0,key='f')=>F.createFurniture(F.getProduct(id),x,y,key);
test('catalog covers nine categories, searchable and distinct original models within editable bounds',()=>{
 assert.ok(F.CATALOG.length>=99);assert.equal(F.CATEGORIES.length,9);assert.equal(new Set(F.CATALOG.map(p=>p.id)).size,F.CATALOG.length);
 assert.ok(F.searchCatalog('oven','Kitchen').length>0);assert.equal(F.searchCatalog('oven','Bedroom').length,0);
 assert.ok(new Set(F.CATALOG.map(p=>p.shape)).size>25);
 for(const p of F.CATALOG){assert.ok(F.validFurniture(make(p.id)));const parts=F.furnitureParts(p.shape);assert.ok(parts.length>0);
  for(const a of parts){assert.ok(a.x-a.w/2>=-.500001&&a.x+a.w/2<=.500001,p.id);assert.ok(a.z-a.d/2>=-.500001&&a.z+a.d/2<=.500001,p.id);assert.ok(a.y-a.h/2>=-.000001&&a.y+a.h/2<=1.000001,p.id);}
 }
});
test('furniture serialization, validation, identifiers, removal and backwards compatibility',()=>{
 const p=M.sample(),l=p.levels[0];delete l.furniture;assert.deepEqual(M.validateProject(p).levels[0].furniture,[]);
 l.furniture=[make('bed-double',1000,1500,'a')];assert.deepEqual(M.validateProject(JSON.parse(JSON.stringify(p))),p);
 const f=l.furniture[0];assert.equal(M.findElement(l,f.id),f);
 assert.equal(F.furniturePatch(f,{width:-1}),null);assert.equal(F.furniturePatch(f,{elevation:-1}),null);assert.ok(F.furniturePatch(f,{rotation:45}));assert.equal(F.furniturePatch(f,{elevation:900}),null);assert.equal(F.furniturePatch(f,{width:1800}).width,1800);
 const invalid=M.clone(p);invalid.levels[0].furniture[0].color='bad';assert.throws(()=>M.validateProject(invalid));
 const duplicate=M.clone(p);duplicate.levels[0].furniture.push({...f});assert.throws(()=>M.validateProject(duplicate));
 M.removeElement(l,f.id);assert.equal(l.furniture.length,0);
});
test('scale-accurate rotated footprint and bounds include furniture without moving architecture origin',()=>{
 const p=M.sample(),l=p.levels[0],key=sceneKey(l),origin=sceneGeometry(l).origin;
 const o={...make('desk',12000,9000),rotation:90};l.furniture.push(o);
 const pts=F.footprint(o),xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
 assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-o.depth)<1e-6);
 assert.ok(Math.abs(Math.max(...ys)-Math.min(...ys)-o.width)<1e-6);
 assert.equal(sceneKey(l),key);assert.deepEqual(sceneGeometry(l).origin,origin);assert.ok(M.bounds(l).x+M.bounds(l).width>12000);
});
test('rotated and vertically separated collisions respect exact wall gaps and nonblocking furniture',()=>{
 const l=M.blank().levels[0],a=make('desk',0,0,'a'),b={...make('desk',100,0,'b'),rotation:40};l.furniture=[a,b];assert.ok(F.collisions(l,a).includes('furniture'));
 b.elevation=a.height;assert.ok(!F.collisions(l,a).includes('furniture'));
 l.walls=[M.wall({x:-2000,y:0},{x:2000,y:0},150,2700)];l.openings=[M.createOpening(l.walls[0],'door',2000,1100)];
 const chair=make('dining-chair',0,0,'c');assert.ok(!F.collisions(l,chair).includes('wall'));chair.x=1200;assert.ok(F.collisions(l,chair).includes('wall'));
});
test('grid snapping, edge snapping and collision-free initial placement',()=>{
 const l=M.blank().levels[0],o=make('desk');assert.deepEqual(F.snapFurniture(l,o,740,260,500),{x:500,y:500});assert.deepEqual(F.snapFurniture(l,o,740,260,0),{x:740,y:260});
 const p=M.sample(),level=p.levels[0],r=detectRooms(level),product=F.getProduct('bed-double'),pos=F.findPlacement(level,product,r,{x:4900,y:3500},250);
 const item={...F.createFurniture(product,pos.x,pos.y,'placed'),...pos};assert.deepEqual(F.collisions(level,item),[]);
});
test('Three.js furniture layer reuses meshes for transforms and recreates only changed finishes',()=>{
 const scene=new THREE.Scene(),layer=furnitureLayer(THREE,scene),o={...make('bed-double'),material:'paint'};
 layer.sync([o],{x:0,z:0});let meshes=layer.pickables();assert.ok(meshes.length>1);const first=meshes[0];
 layer.sync([{...o,x:1000,rotation:90,width:2000}],{x:0,z:0});assert.equal(layer.pickables()[0],first);assert.equal(first.parent.position.x,1);assert.equal(first.parent.scale.x,2);
 layer.sync([{...o,color:'#ff0000'}],{x:0,z:0});assert.notEqual(layer.pickables()[0],first);
 layer.sync([],{x:0,z:0});assert.equal(layer.pickables().length,0);layer.dispose();
});

test('catalog default dimensions, editable placed sizes, mounting rules and legacy sizes',()=>{
 const floor=make('toilet'),wall=make('toilet-wall'),sink=make('sink-single');
 assert.equal(F.canElevate(floor),false);assert.equal(F.canElevate(wall),true);assert.equal(F.canElevate(sink),true);
 assert.equal(F.furniturePatch(floor,{elevation:100}),null);
 assert.equal(F.furniturePatch(wall,{elevation:350}).elevation,350);
 assert.equal(F.furniturePatch(sink,{width:600}).width,600);assert.equal(F.furniturePatch(sink,{width:0}),null);assert.equal(F.furniturePatch(sink,{width:50001}),null);
 const legacy={...floor,width:420,elevation:200};assert.ok(F.validFurniture(legacy));assert.equal(F.furniturePatch(legacy,{x:200}).width,420);
 for(const id of ['sink-single','sink-double','tap-kitchen','tap-basin','basin-wall','bidet','shower-system','shower-tray','bath-freestanding','vanity-floating'])assert.ok(F.getProduct(id),id);
 assert.ok(F.searchCatalog('faucet').length>=3);assert.ok(F.searchCatalog('sink').length>=5);
});
test('mount-compatible countertop insertion and intentional fixture overlap',()=>{
 const l=M.blank().levels[0],host=make('cabinet-base',0,0,'host');l.furniture=[host];
 const p=F.getProduct('sink-single'),pos=F.findPlacement(l,p,[],{x:1000,y:1000},0),sink={...make(p.id,0,0,'sink'),...pos};
 assert.equal(sink.elevation,700);assert.deepEqual(F.collisions(l,sink),[]);
 l.furniture.push(sink);
 assert.ok(F.collisions(l,{...sink,id:'other'}).includes('furniture'));
 const tap=make('tap-kitchen',0,0,'tap');assert.deepEqual(F.collisions(l,tap),[]);
});

test('a selected object keeps its own materials, previews its transform and survives a refresh',()=>{
 const scene=new THREE.Scene(),layer=furnitureLayer(THREE,scene),o={...make('bed-double'),material:'paint'},origin={x:0,z:0};
 layer.sync([o],origin);const mesh=layer.pickables()[0];
 assert.ok(!mesh.parent.children.some(n=>n.isLineSegments));
 layer.preview({...o,x:500,y:200},origin);assert.equal(mesh.parent.position.x,.5);
 layer.sync([{...o,color:'#ff0000'}],origin);assert.equal(layer.pickables()[0].userData.id,o.id);
 assert.equal(layer.pickables()[0].material.emissive.getHex(),0);layer.dispose();
});

test('position sliders travel between the walls an object faces',()=>{
 const room={points:[{x:0,y:0},{x:4000,y:0},{x:4000,y:3000},{x:2000,y:3000},{x:2000,y:5000},{x:0,y:5000}]};
 const o={x:1000,y:1000,width:1000,depth:600,rotation:0};
 assert.deepEqual(F.roomSpan([room],o,'x'),{min:500,max:3500});
 assert.deepEqual(F.roomSpan([room],{...o,y:4000},'x'),{min:500,max:1500});
 const turned=F.roomSpan([room],{...o,rotation:90},'x');assert.ok(Math.abs(turned.min-300)<1e-6&&Math.abs(turned.max-3700)<1e-6);
 assert.equal(F.roomSpan([room],{...o,x:9000},'x'),null);
});

test('automatic wall placement aligns wall-mounted and floor-standing items with the inner face',()=>{
 const l=M.sample().levels[0],rs=detectRooms(l);
 for(const id of ['mirror','wardrobe','fridge','bed-double','toilet']){
  const p=F.getProduct(id),pos=F.findPlacement(l,p,rs,{x:4900,y:3500},250),item={...make(id),...pos};
  assert.ok(l.walls.some(w=>F.footprint(item).slice(0,2).every(pt=>Math.abs(M.projectPoint(w,pt).distance-w.thickness/2)<.001)),id);
  assert.deepEqual(F.collisions(l,item),[]);
 }
});

test('wall-backed 3D models reach their advertised rear face',()=>{
 for(const id of ['sofa-3','bed-double','wardrobe','fridge','washer','dishwasher','range','mirror','shower-system','toilet','bidet','vanity-double']){
  const parts=F.furnitureParts(F.getProduct(id).shape);
  assert.ok(Math.abs(Math.min(...parts.map(p=>p.z-p.d/2))+.5)<1e-8,id+' has a recessed rear surface');
 }
});

