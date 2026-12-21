/** Deterministic locally generated material textures; no external assets or requests. */
export function materialCanvas(finish,{detail=false}={}){
  const c=document.createElement('canvas');c.width=c.height=detail?512:256;const ctx=c.getContext('2d');ctx.scale(c.width/256,c.height/256);
  ctx.fillStyle=finish.color;ctx.fillRect(0,0,256,256);
  let seed=127;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const stroke=(color,width,x,y,x2,y2)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();};
  const m=finish.material;
  if(m==='oak'||m==='laminate'){
    for(let i=0;i<6;i++){const y=i*256/6;ctx.fillStyle=rand()<.5?'#00000012':'#ffffff15';ctx.fillRect(0,y,256,256/6);
      stroke('#30241455',1,0,y,256,y);const x=(i*83+40)%256;stroke('#30241455',1,x,y,x,y+256/6);}
    if(detail){
      // Layer curved grain over boards; individual waves and knots remain
      // deterministic for saved projects and repeatable render batches.
      for(let i=0;i<80;i++){const y=rand()*256,x=rand()*256,dx=30+rand()*120;ctx.strokeStyle=i%3?'#3f2a162b':'#ffffff21';ctx.lineWidth=.25+rand()*.65;ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+dx*.33,y+rand()*3-1.5,x+dx*.66,y-rand()*3,x+dx,y);ctx.stroke();}
      for(let i=0;i<4;i++){const x=20+rand()*216,y=15+rand()*226;for(let j=1;j<5;j++){ctx.strokeStyle='#4b311e26';ctx.lineWidth=.6;ctx.beginPath();ctx.ellipse(x,y,j*4,j*1.6,.12,0,Math.PI*2);ctx.stroke();}}
    }
    for(let i=0;i<(detail?420:180);i++){const y=rand()*256,x=rand()*256;stroke(rand()<.5?'#ffffff16':'#281b1220',.7,x,y,x+15+rand()*65,y+(rand()-.5)*2);}
  }else if(m==='tile'||m==='brick'){
    const n=m==='tile'?2:5;for(let i=0;i<n;i++){const y=i*256/n;stroke('#00000045',2,0,y,256,y);for(let j=0;j<(m==='tile'?2:3);j++){const x=((j+(m==='brick'&&i%2?.5:0))*256/(m==='tile'?2:3))%256;stroke('#00000045',2,x,y,x,y+256/n);}}
  }else if(m==='marble'){
    for(let i=0;i<18;i++){ctx.strokeStyle=i%4?'#6a686522':'#58575455';ctx.lineWidth=.5+rand()*2;ctx.beginPath();const y=rand()*360-60;ctx.moveTo(-20,y);ctx.bezierCurveTo(55,y-70,140,y+90,276,y-35);ctx.stroke();}
  }else if(m==='concrete'||m==='plaster'||m==='carpet'){
    if(detail&&m==='carpet'){for(let i=0;i<256;i+=2){stroke('#ffffff10',.6,i,0,i,256);stroke('#00000011',.5,0,i,256,i);}}
    for(let i=0;i<(m==='carpet'?9500:2400);i++){ctx.fillStyle=rand()<.5?'#ffffff18':'#00000017';ctx.fillRect(rand()*256,rand()*256,m==='carpet'?1:1+rand()*3,m==='carpet'?2:1+rand()*3);}
  }else return c;
  return c;
}
export function materialTexture(THREE,finish,wall=false,options={}){
  if(["paint","satin"].includes(finish.material))return null;
  const map=new THREE.CanvasTexture(materialCanvas(finish,options));map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;return map;
}
