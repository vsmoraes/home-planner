import type { Product, ModelAsset } from '../domain/domain-types';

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
  model?: {
    file: string;
    preview?: string;
    shared?: boolean;
    source: string;
    license: 'CC0-1.0';
    rotation?: number;
  };
}

export interface CatalogRegistry {
  products: Product[];
  tags: Record<string, string[]>;
  models: Record<string, ModelAsset>;
}
