/** A variation is an independent, ordinary plan, never a mutable overlay of its source.
 * Object IDs and finishes are copied exactly, but the project ID is distinct. */
export const variationRoot=p=>p.variationOf||p.id;
export function createVariation(project,id,name){
 const title=String(name??'').trim().slice(0,80);if(!title||!id||id===project.id)throw Error('Enter a unique variation name.');
 const next=JSON.parse(JSON.stringify(project));next.id=id;next.name=title;next.variationOf=variationRoot(project);return next;
}
export function relatedVariations(project,entries){
 const root=variationRoot(project);
 return entries.filter(e=>e.project&&variationRoot(e.project)===root);
}
