import { test } from 'vitest';
import assert from 'node:assert/strict';
import {t,fold,normalizeLocale,setLocale,getLocale} from '../src/i18n/i18n.mjs';
import {CATALOG,searchCatalog} from '../src/domain/furniture.mjs';
import {translations} from '../src/i18n/translations.mjs';
test('every catalog product and category has Spanish and Brazilian Portuguese translations',()=>{
 for(const item of CATALOG)for(const lang of ['es','pt-BR']){
  assert.ok(translations[item.name]?.[lang],item.name);
  assert.ok(translations[item.category]?.[lang],item.category);
 }
 for(const [key,value] of Object.entries(translations)){assert.ok(value.es,key);assert.ok(value['pt-BR'],key);}
});
test('language switch restores English and rejects unsupported locale',()=>{
 assert.equal(t('Project properties','es'),'Propiedades del proyecto');
 assert.equal(t('Project properties','pt-BR'),'Propriedades do projeto');
 assert.equal(setLocale('pt-BR'),'pt-BR');
 assert.equal(getLocale(),'pt-BR');
 assert.equal(setLocale('invalid'),'en');
 assert.equal(normalizeLocale('es'),'es');
 assert.equal(t('Project properties'),'Project properties');
});
test('localized dynamic labels retain unit symbols, numeric values and identifiers',()=>{
 assert.equal(t('3 objects','es'),'3 objetos');
 assert.equal(t('Width (m) slider','pt-BR'),'Controle de Largura (m)');
 assert.equal(t('Wall 2','es'),'Pared 2');
 assert.equal(t('  Saved locally','es'),'  Guardado en este dispositivo');
 assert.equal(t('0.01 m','pt-BR'),'0.01 m');
 assert.equal(t('My custom name','es'),'My custom name');
});
test('localized catalog searches are accent-insensitive and preserve English keywords',()=>{
 assert.ok(searchCatalog('silla de comedor').some(p=>p.id==='dining-chair'));
 assert.ok(searchCatalog('sofa de tres lugares').some(p=>p.id==='sofa-3'));
 assert.ok(searchCatalog('geladeira','Kitchen').some(p=>p.id==='fridge'));
 assert.ok(searchCatalog('dining chair').some(p=>p.id==='dining-chair'));
 assert.equal(fold('Cômoda'),'comoda');
});

