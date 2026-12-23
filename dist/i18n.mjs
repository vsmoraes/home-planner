import {translations} from './translations.mjs';
export const LOCALE_KEY='home-planner.language.v1';
export const LANGUAGES=['en','es','pt-BR'];
export function normalizeLocale(value){return LANGUAGES.includes(value)?value:'en';}
let locale='en';
try{locale=normalizeLocale(localStorage.getItem(LOCALE_KEY));}catch{}
export const getLocale=()=>locale;
export function setLocale(value){locale=normalizeLocale(value);try{localStorage.setItem(LOCALE_KEY,locale);}catch{}return locale;}
const extra={
 'Living / dining / kitchen':['Salón / comedor / cocina','Sala / jantar / cozinha'],
 'Living / dining':['Salón / comedor','Sala / jantar'],
 'Example home':['Vivienda de ejemplo','Casa de exemplo'],
 'Example home · 100 m²':['Vivienda de ejemplo · 100 m²','Casa de exemplo · 100 m²'],
 'Untitled home':['Vivienda sin título','Casa sem título'],
 '3D:':['3D:','3D:'],
 'No matching items in All.':['No hay resultados.','Nenhum resultado.']
};
const lowerKeys=new Map(Object.keys(translations).map(key=>[key.toLowerCase(),key]));
const pick=(es,pt,lang)=>lang==='es'?es:pt;
const singular={wall:'Wall',door:'Door',window:'Window',column:'Column',label:'Label',dimension:'Dimension',cutout:'Cutout',furniture:'Furniture',element:'Element'};
function noun(value,lang){return t(singular[value.toLowerCase()]??value,lang);}
export function t(value,lang=locale){
 if(typeof value!=='string'||lang==='en'||!value.trim())return value;
 const key=value.trim(),raw=translate(key,lang);
 return value.slice(0,value.indexOf(key))+raw+value.slice(value.indexOf(key)+key.length);
}
function translate(key,lang){
 if(Object.hasOwn(translations,key))return translations[key][lang];
 if(Object.hasOwn(extra,key))return pick(...extra[key],lang);
 let m;
 const f=(es,pt)=>pick(es,pt,lang);
 if((m=key.match(/^(.+) \((m|ft|°)\)$/)))return t(m[1],lang)+' ('+m[2]+')';
 if((m=key.match(/^(.+) slider$/)))return f('Control de ','Controle de ')+t(m[1],lang);
 if((m=key.match(/^(.+) tool properties$/i)))return f('Propiedades de herramienta: ','Propriedades da ferramenta: ')+noun(m[1],lang);
 if((m=key.match(/^(.+) properties$/i)))return f('Propiedades: ','Propriedades: ')+noun(m[1],lang);
 if((m=key.match(/^(.+) tool active$/i)))return f('Herramienta activa: ','Ferramenta ativa: ')+noun(m[1],lang);
 if((m=key.match(/^(.+) tool$/i)))return f('Herramienta: ','Ferramenta: ')+noun(m[1],lang);
 if((m=key.match(/^(.+) \(([VWDNCLMH])\)$/)))return t(m[1],lang)+' ('+m[2]+')';
 if((m=key.match(/^(\d+) (element|elements|item|items|object|objects)$/)))return m[1]+' '+({element:'elemento',elements:'elementos',item:f('artículo','item'),items:f('artículos','itens'),object:f('objeto','objeto'),objects:'objetos'}[m[2]]);
 if((m=key.match(/^(.+) selected$/)))return f('Selección: ','Seleção: ')+t(m[1].replace(' · Locked',''),lang)+(m[1].endsWith(' · Locked')?' · '+t('Locked',lang):'');
 if((m=key.match(/^(wall|door|window|column|cutout|room) (\d+)(.*)$/i)))return noun(m[1],lang)+' '+m[2]+m[3];
 if((m=key.match(/^(.+) floor$/)))return f('Suelo: ','Piso: ')+t(m[1],lang);
 if((m=key.match(/^Locate (.+)$/)))return f('Localizar ','Localizar ')+noun(m[1],lang);
 if((m=key.match(/^Delete (.+)$/)))return f('Eliminar ','Excluir ')+noun(m[1],lang);
 if((m=key.match(/^Add (.+)$/)))return f('Añadir ','Adicionar ')+noun(m[1],lang);
 if((m=key.match(/^Drawing (.+)$/)))return f('Dibujando: ','Desenhando: ')+noun(m[1],lang);
 if((m=key.match(/^Nudge (.+)$/)))return f('Mover ','Mover ')+m[1];
 if((m=key.match(/^Color (#[a-f0-9]+)$/i)))return t('Color',lang)+' '+m[1];
 if((m=key.match(/^No matching items in (.+)\.$/)))return f('Sin resultados en ','Nenhum resultado em ')+t(m[1],lang)+'.';
 if((m=key.match(/^Host wall: (.+)\. Opening remains attached to the wall\.$/)))return f('Pared de soporte: ','Parede de suporte: ')+m[1]+f('. El hueco permanece unido a la pared.','. A abertura permanece ligada à parede.');
 if((m=key.match(/^(.+) thick$/)))return m[1]+f(' de grosor',' de espessura');
 if((m=key.match(/^(.+) · (\d+)( \(locked\))?$/)))return t(m[1],lang)+' · '+m[2]+(m[3]?' ('+t('Locked',lang)+')':'');
 if((m=key.match(/^(.+) · (\d+) (objects?)$/)))return t(m[1],lang)+' · '+t(m[2]+' '+m[3],lang);
 if((m=key.match(/^Possible overlap: (.+?)(\. Check spacing\.)?$/)))return f('Posible solapamiento: ','Possível sobreposição: ')+m[1].split(', ').map(v=>noun(v,lang)).join(', ')+(m[2]?f('. Comprueba el espacio.','. Verifique o espaço.'):'');
 if((m=key.match(/^Added (.+) · (Possible overlap: .+)$/)))return f('Añadido: ','Adicionado: ')+t(m[1],lang)+' · '+t(m[2],lang);
 if((m=key.match(/^Deleted (.+?)(?: and (\d+) attached openings?)? · Undo to restore$/)))return f('Eliminado: ','Excluído: ')+noun(m[1],lang)+(m[2]?f(' y ',' e ')+m[2]+f(' huecos asociados',' aberturas vinculadas'):'')+f(' · Deshacer para restaurar',' · Desfazer para restaurar');
 if((m=key.match(/^Missing (.+)$/)))return f('Falta: ','Ausente: ')+noun(m[1],lang);
 const canonical=lowerKeys.get(key.toLowerCase());return canonical?translations[canonical][lang]:key;
}
/** Accent-insensitive search matches translated terms without changing stable product IDs. */
export function fold(value){return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
export function searchTerms(...values){return values.flatMap(v=>LANGUAGES.map(lang=>t(v,lang))).join(' ');}
const originals=new WeakMap(),attrs=new WeakMap();
const translatable=['title','aria-label','placeholder','alt','content'];
const skip='script, style, svg, canvas, [data-i18n-skip], #project-name, [data-saved-plan] b';
function localText(node){
 const parent=node.parentElement;if(!parent||parent.closest(skip))return;
 const prev=originals.get(node),raw=prev&&node.data===prev.output?prev.raw:node.data,output=t(raw);
 originals.set(node,{raw,output});if(node.data!==output)node.data=output;
}
function localAttributes(el){
 if(el.closest(skip))return;
 let states=attrs.get(el);if(!states){states={};attrs.set(el,states);}
 for(const key of translatable){if(!el.hasAttribute(key)||key==='content'&&!el.matches('meta[name=description]'))continue;
  const val=el.getAttribute(key),prev=states[key],raw=prev&&prev.output===val?prev.raw:val,output=t(raw);states[key]={raw,output};
  if(val!==output)el.setAttribute(key,output);
 }
}
export function localizeTree(root){
 if(root.nodeType===3){localText(root);return;}
 if(root.nodeType!==1&&root.nodeType!==9)return;
 if(root.nodeType===1&&root.closest(skip))return;
 if(root.nodeType===1)localAttributes(root);
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode(n){return n.nodeType===1&&n.matches(skip)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}});
 for(let n=walker.nextNode();n;n=walker.nextNode()){if(n.nodeType===3)localText(n);else localAttributes(n);}
}
export function originalText(el){return [...el.childNodes].map(n=>n.nodeType===3?(originals.get(n)?.raw??n.data):n.textContent).join('');}
function applyLocale(){
 document.documentElement.lang=locale;
 document.title=t('Home Planner — Floor plan editor');
 document.querySelector('#plan')?.setAttribute('aria-label',t('Editable floor plan canvas'));
 for(const el of document.querySelectorAll('[data-language]'))el.value=locale;
 localizeTree(document.documentElement);
}
export function installLocalization(onChange){
 applyLocale();
 const observer=new MutationObserver(records=>{
  for(const record of records){
   if(record.type==='characterData')localText(record.target);
   else if(record.type==='attributes')localAttributes(record.target);
   else for(const n of record.addedNodes)localizeTree(n);
  }
 });
 observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:translatable});
 document.addEventListener('change',e=>{if(!e.target.matches('[data-language]'))return;setLocale(e.target.value);applyLocale();onChange?.();});
 return observer;
}
