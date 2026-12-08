import type { ImageMetadata } from 'astro';
import { posix } from 'node:path';
import { buildCatalog, type Catalog } from './catalog-core';

export * from './catalog-core';

const categoryFiles = import.meta.glob<string>('/src/content/categories/**/*.{yaml,yml,md}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const productFiles = import.meta.glob<string>('/src/content/products/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const siteFiles = import.meta.glob<string>('/src/content/sites/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const itemFiles = import.meta.glob<string>('/src/content/items/**/*.{yaml,yml}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const contentImages = import.meta.glob<ImageMetadata>(
  '/src/content/**/*.{png,jpg,jpeg,webp,gif}',
  {
    import: 'default',
    eager: true,
  },
);

function toEntries(record: Record<string, string>): Array<{ filePath: string; raw: string }> {
  return Object.entries(record)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([filePath, raw]) => ({ filePath, raw }));
}

export function loadCatalog(): Catalog {
  return buildCatalog(
    {
      categories: toEntries(categoryFiles),
      products: toEntries(productFiles),
      sites: toEntries(siteFiles),
      items: toEntries(itemFiles),
    },
    {
      resolveAsset: (sourcePath, relativeImagePath) => {
        const resolvedPath = posix.normalize(posix.join(posix.dirname(sourcePath), relativeImagePath));
        const asset = contentImages[resolvedPath];
        if (!asset) {
          throw new Error(
            `Content file "${sourcePath}" references missing co-located image "${relativeImagePath}" (resolved to "${resolvedPath}")`,
          );
        }
        return {
          src: asset.src,
          width: asset.width,
          height: asset.height,
        };
      },
    },
  );
}

let cachedCatalog: Catalog | null = null;
export function getCatalog(): Catalog {
  if (!cachedCatalog) {
    cachedCatalog = loadCatalog();
  }
  return cachedCatalog;
}
