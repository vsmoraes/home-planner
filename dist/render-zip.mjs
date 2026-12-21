/** Store-only ZIP: PNGs are already compressed. No dependency or network. */
const encoder=new TextEncoder();
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function header(size){const bytes=new Uint8Array(size),v=new DataView(bytes.buffer);return {bytes,u16:(o,n)=>v.setUint16(o,n,true),u32:(o,n)=>v.setUint32(o,n,true)};}
export async function makeRenderZip(files){
 if(files.length>65535)throw Error('Too many images for one ZIP.');
 const chunks=[],central=[];let offset=0,centralSize=0;
 for(const f of files){
  const name=encoder.encode(f.name),data=new Uint8Array(await f.blob.arrayBuffer()),size=data.length,crc=crc32(data);
  if(offset+size+name.length+100>0xffffffff)throw Error('This export exceeds the ZIP size limit.');
  const local=header(30);local.u32(0,0x04034b50);local.u16(4,20);local.u16(6,0x800);local.u16(12,33);local.u32(14,crc);local.u32(18,size);local.u32(22,size);local.u16(26,name.length);
  chunks.push(local.bytes,name,data);
  const c=header(46);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u16(14,33);c.u32(16,crc);c.u32(20,size);c.u32(24,size);c.u16(28,name.length);c.u32(42,offset);
  central.push(c.bytes,name);centralSize+=46+name.length;offset+=30+name.length+size;
 }
 if(offset+centralSize+22>0xffffffff)throw Error('This export exceeds the ZIP size limit.');
 const end=header(22);end.u32(0,0x06054b50);end.u16(8,files.length);end.u16(10,files.length);end.u32(12,centralSize);end.u32(16,offset);
 return new Blob([...chunks,...central,end.bytes],{type:'application/zip'});
}
