"""One-time developer asset preparation. The deployed editor never calls the asset API.
Uses selected CC0 Poly Haven models and textures; retains provenance and local bytes.
"""
from pathlib import Path
import json, hashlib, subprocess, struct, io, concurrent.futures
from PIL import Image,ImageOps
BASE=Path(__file__).resolve().parents[1]
CACHE=BASE/'.research-assets'
OUT=BASE/'public/assets'
OUT.mkdir(exist_ok=True)
CACHE.mkdir(exist_ok=True)
MODELS={
 'sofa-2':'sofa_02','sofa-3':'sofa_03','armchair':'modern_arm_chair_01',
 'coffee-table':'modern_coffee_table_01','tv-console':'modern_wooden_cabinet',
 'sideboard':'modern_wooden_cabinet','dining-chair':'dining_chair_02',
 'round-table':'round_wooden_table_01','table-small':'wooden_table_02','dining-table':'wooden_table_02',
 'nightstand':'side_table_01','plant':'potted_plant_02','vase':'ceramic_vase_01',
 'pendant':'modern_ceiling_lamp_01','range':'electric_stove','bookcase':'wooden_bookshelf_worn'
}
MATERIALS={'oak':'oak_wood_planks','woodgrain':'oak_veneer_01','weave':'rough_linen','leather':'leather_white','tile':'large_grey_tiles','marble':'marble_01','plaster':'white_plaster_02','concrete':'smooth_concrete_floor','carpet':'dirty_carpet'}
def fetch(url,path,md5=None):
 path.parent.mkdir(parents=True,exist_ok=True)
 if path.exists() and (not md5 or hashlib.md5(path.read_bytes()).hexdigest()==md5):return path
 subprocess.run(['curl','-fSL','--silent','--show-error','--retry','1','--max-time','40','-A','Home-Planner/1.1 development asset preparation',url,'-o',str(path)],check=True)
 if md5 and hashlib.md5(path.read_bytes()).hexdigest()!=md5:raise ValueError('checksum mismatch '+str(path))
 return path
def file_api(k):return json.loads(fetch('https://api.polyhaven.com/files/'+k,CACHE/(k+'.json')).read_text())
def blob(entry,path):return fetch(entry['url'],path,entry.get('md5'))
def align(buf):
 while len(buf)%4:buf.append(0)
def model(asset):
 info=file_api(asset)['gltf']['1k']['gltf'];folder=CACHE/asset
 src=blob(info,folder/(asset+'.gltf'))
 doc=json.loads(src.read_text())
 for name,entry in info.get('include',{}).items():blob(entry,folder/name)
 if len(doc['buffers'])!=1: raise ValueError('multiple buffers')
 buf=bytearray((folder/doc['buffers'][0]['uri']).read_bytes());align(buf)
 for im in doc.get('images',[]):
  uri=im.pop('uri',None)
  if not uri:continue
  p=folder/uri; img=Image.open(p)
  # 1K diffuse detail, capped 768 for normal/ARM to avoid large texture memory.
  size=1024 if 'diff' in uri.lower() else 768
  img.thumbnail((size,size),Image.Resampling.LANCZOS)
  dst=io.BytesIO()
  if img.mode=='RGBA':img.save(dst,format='PNG',optimize=True);mime='image/png'
  else:img.convert('RGB').save(dst,format='JPEG',quality=84,optimize=True);mime='image/jpeg'
  data=dst.getvalue();start=len(buf);buf.extend(data);doc.setdefault('bufferViews',[]).append({'buffer':0,'byteOffset':start,'byteLength':len(data)});im['bufferView']=len(doc['bufferViews'])-1;im['mimeType']=mime;align(buf)
 doc['buffers']=[{'byteLength':len(buf)}]
 # Remove animations and embedded lights from static catalog assets.
 doc.pop('animations',None)
 for n in doc.get('nodes',[]):
  if 'extensions' in n:n['extensions'].pop('KHR_lights_punctual',None)
 js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
 glb=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(buf))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf
 if len(glb)>2_000_000: raise ValueError('model above 2MB budget '+asset+': '+str(len(glb)))
 p=OUT/(asset+'.glb');p.write_bytes(glb)
 print('Model',asset,len(glb),flush=True)
 return asset
def texture(pair):
 key,asset=pair;meta=file_api(asset)
 out={}
 for role,choices in [('albedo',['Diffuse','Color']),('normal',['nor_gl']),('roughness',['Rough'])]:
  data=next((meta[k] for k in choices if k in meta),None)
  if not data:continue
  entry=data['1k'].get('jpg') or data['1k'].get('png')
  if not entry:continue
  p=blob(entry,CACHE/asset/(role+'.'+('jpg' if 'jpg' in data['1k'] else 'png')))
  im=Image.open(p).convert('RGB');im.thumbnail((768,768),Image.Resampling.LANCZOS)
  if role=='albedo':
   # Store neutral detail so the saved user color remains the material color.
   im=ImageOps.grayscale(im);im=ImageOps.autocontrast(im,cutoff=1).point(lambda x:round(143+x*.44)).convert('RGB')
  name=key+'-'+role+'.jpg';im.save(OUT/name,format='JPEG',quality=84,optimize=True);out[role]=name
 print('Texture',key,asset,flush=True)
 return key,{'source':asset,**out}
if __name__=='__main__':
 results={}; mats={}
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
  work={ex.submit(model,a):('model',a) for a in sorted(set(MODELS.values()))}
  work.update({ex.submit(texture,p):('texture',p[0]) for p in MATERIALS.items()})
  for f in concurrent.futures.as_completed(work):
   category,k=work[f]
   try:
    result=f.result()
    if category=='model':results[k]=True
    else:mats[result[0]]=result[1]
   except Exception as e:print('Skipped',k,str(e),flush=True)
 catalog={k:{'file':a+'.glb','source':a,'rotation':0} for k,a in MODELS.items() if results.get(a)}
 manifest={'license':'CC0-1.0','source':'https://polyhaven.com/license','models':catalog,'materials':mats}
 (OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
 print('Completed',len(catalog),'catalog items',len(mats),'materials',flush=True)
 # Generate locally served catalog thumbnails, credits and environment map.
 model_meta=json.loads(fetch('https://api.polyhaven.com/assets?t=models',CACHE/'models.json').read_text())
 texture_meta=json.loads(fetch('https://api.polyhaven.com/assets?t=textures',CACHE/'textures.json').read_text())
 for asset in sorted({s['source'] for s in catalog.values()}):
  try:
   im=Image.open(fetch(model_meta[asset]['thumbnail_url'],CACHE/(asset+'-preview.webp'))).convert('RGBA')
   im=ImageOps.contain(im,(208,208));bg=Image.new('RGBA',(288,208),'#eee9df')
   bg.alpha_composite(im,((288-im.width)//2,(208-im.height)//2));name=asset+'-preview.jpg';bg.convert('RGB').save(OUT/name,quality=85)
   for spec in catalog.values():
    if spec['source']==asset:spec['preview']=name
  except Exception as e:print('Preview fallback',asset,e)
 try:
  blob(file_api('studio_small_09')['hdri']['1k']['hdr'],OUT/'studio.hdr');manifest['environment']='studio.hdr'
 except Exception as e:print('Environment fallback',e)
 (OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
 (BASE/'src/rendering/asset-manifest.mts').write_text('import type { AssetManifest } from \"../domain/domain-types\";\nexport const REALISTIC_ASSETS: AssetManifest = Object.freeze('+json.dumps(manifest,indent=2)+');\n')
 ids={s['source'] for s in catalog.values()}|{s['source'] for s in mats.values()}
 (OUT/'CREDITS.md').write_text('# CC0 realistic assets\n\nSource: [Poly Haven](https://polyhaven.com) · [CC0 license](https://polyhaven.com/license). Models and textures resized and adapted for Home Planner.\n\n'+''.join('- ['+i+'](https://polyhaven.com/a/'+i+') — '+', '.join((model_meta.get(i) or texture_meta.get(i))['authors'])+'\n' for i in sorted(ids))+('- [Studio Small 09](https://polyhaven.com/a/studio_small_09) — HDR environment\n' if 'environment' in manifest else ''))

