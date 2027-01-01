import type { CabinetLayout, Product, ModelAsset } from '../domain/domain-types';

export type ModelLicense = 'CC0-1.0' | 'CC-BY-3.0' | 'CC-BY-4.0';

export interface ObjectDefinition {
  $schema?: string;
  id: string;
  name: string;
  category: string;
  shape: string;
  dimensions: Pick<Product, 'width' | 'depth' | 'height'>;
  material: string;
  color: string;
  mount?: string;
  elevation?: number;
  tags?: string[];
  layout?: CabinetLayout;
  model?: {
    file: string;
    preview?: string;
    shared?: boolean;
    /** Name of the work as its author published it; required for CC BY. */
    title?: string;
    author: string;
    source: string;
    license: ModelLicense;
    /** What was altered from the original; required for CC BY. */
    changes?: string;
    rotation?: number;
  };
}

export interface ModelCredit {
  id: string;
  name: string;
  title?: string;
  author: string;
  source: string;
  license: ModelLicense;
  changes?: string;
}

export interface CatalogRegistry {
  products: Product[];
  tags: Record<string, string[]>;
  models: Record<string, ModelAsset>;
}

export interface CollectedCatalog extends CatalogRegistry {
  credits: ModelCredit[];
}
