import type { ProjectIdentity } from './domain-types';
/** A variation is an independent, ordinary plan, never a mutable overlay of its source.
 * Object IDs and finishes are copied exactly, but the project ID is distinct. */
export const variationRoot = (p: ProjectIdentity) => p.variationOf || p.id;
export function createVariation<P extends ProjectIdentity>(
  project: P,
  id: string,
  name: unknown,
): P {
  const title = String(name ?? '')
    .trim()
    .slice(0, 80);
  if (!title || !id || id === project.id) throw Error('Enter a unique variation name.');
  const next = JSON.parse(JSON.stringify(project)) as P;
  next.id = id;
  next.name = title;
  next.variationOf = variationRoot(project);
  return next;
}
export function relatedVariations<E extends { project?: ProjectIdentity | null }>(
  project: ProjectIdentity,
  entries: E[],
): E[] {
  const root = variationRoot(project);
  return entries.filter((e) => e.project && variationRoot(e.project) === root);
}
