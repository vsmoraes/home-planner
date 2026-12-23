export const objects=[
 {file:'sofa_03.glb',size:[2.2,.9,.9],at:[0,0,-1.7]},
 {file:'modern_arm_chair_01.glb',size:[.8,.85,.85],at:[-1.6,0,-.2]},
 {file:'modern_coffee_table_01.glb',size:[1.1,.45,.6],at:[0,0,-.2]},
 {file:'modern_wooden_cabinet.glb',size:[1.5,.7,.45],at:[1.8,0,-1.6]}];
export const boxes=[{size:[5,.15,4.2],at:[0,-.075,0],color:'#b88d5d'},{size:[5,2.7,.15],at:[0,1.35,-2.1],color:'#e9e6db'},{size:[.15,2.7,4.2],at:[-2.5,1.35,0],color:'#e9e6db'}];
export const camera=[6,5,7],target=[0,.6,0];
export async function measure(draw,finish){for(let i=0;i<8;i++){draw(i);await new Promise(requestAnimationFrame);}const times=[];for(let i=0;i<30;i++){const start=performance.now();draw(i);finish();times.push(performance.now()-start);await new Promise(requestAnimationFrame);}times.sort((a,b)=>a-b);return {medianMs:times[15],p95Ms:times[28]};}
