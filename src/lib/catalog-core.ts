import { posix } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { parseMarkdownDocument, renderMarkdown } from './markdown';
import {
  CategorySchema,
  ItemSchema,
  ProductFrontmatterSchema,
  SiteFrontmatterSchema,
  type Category,
  type ImageExample,
  type Item,
  type ItemSectionEntry,
  type ProductFrontmatter,
  type ProductSection,
  type SiteFrontmatter,
} from './schema';

export interface Product extends ProductFrontmatter {
  body: string;
  bodyHtml: string;
  sourcePath: string;
}

export interface Site extends SiteFrontmatter {
  body: string;
  bodyHtml: string;
  sourcePath: string;
}

export interface CategoryRecord extends Category {
  bodyHtml: string;
  sourcePath: string;
}

export interface ItemRecord extends Item {
  sourcePath: string;
}

export interface ResolvedItemSection {
  id: string;
  name: string;
  url?: string;
  note?: string;
  status: 'active' | 'todo';
}

export interface ResolvedAsset {
  src: string;
  width?: number;
  height?: number;
}

export interface ResolvedExampleImage {
  src: string;
  width?: number;
  height?: number;
  caption?: string;
  section?: string;
  featured: boolean;
  targetUrl?: string;
  site?: Site;
  product?: Product;
}

export interface ProductItemEntry {
  item: ItemRecord;
  site: Site;
  isPortal: boolean;
  featuredImages: ResolvedExampleImage[];
  allImages: ResolvedExampleImage[];
  resolvedSections: ResolvedItemSection[];
}

export interface ProductReferenceRow {
  site: Site;
  item: ItemRecord;
  url?: string;
  note?: string;
  status: 'active' | 'todo';
}

export interface ProductSectionView {
  section: ProductSection;
  descriptionHtml?: string;
  featuredImages: ResolvedExampleImage[];
  otherSources: ProductReferenceRow[];
}

export interface ProductEntry {
  product: Product;
  category: CategoryRecord;
  breadcrumbs: CategoryRecord[];
  items: ProductItemEntry[];
  sections: ProductSectionView[];
  /** Product-level featured images when product has no sub-sections */
  featuredImages: ResolvedExampleImage[];
  /** Product-level non-featured standard sources when product has no sub-sections */
  otherSources: ProductReferenceRow[];
  portalItems: ProductItemEntry[];
}

export interface CategoryNode {
  category: CategoryRecord;
  breadcrumbs: CategoryRecord[];
  children: CategoryNode[];
  products: ProductEntry[];
  directProductCount: number;
  totalProductCount: number;
}

export interface SiteProductEntry {
  product: Product;
  category: CategoryRecord;
  breadcrumbs: CategoryRecord[];
  item: ItemRecord;
  isPortal: boolean;
  featuredImages: ResolvedExampleImage[];
  resolvedSections: ResolvedItemSection[];
}

export interface SiteCategoryGroup {
  category: CategoryRecord;
  breadcrumbs: CategoryRecord[];
  products: SiteProductEntry[];
}

export interface SiteEntry {
  site: Site;
  items: Array<{ item: ItemRecord; product: Product; category: CategoryRecord }>;
  categoryGroups: SiteCategoryGroup[];
}

export interface SidebarCategoryNode {
  id: string;
  name: string;
  children: SidebarCategoryNode[];
  products: Array<{
    id: string;
    name: string;
    sectionCount: number;
    itemCount: number;
  }>;
}

export interface SidebarSiteItem {
  id: string;
  name: string;
  status: 'active' | 'todo';
  itemCount: number;
}

export interface Catalog {
  categories: CategoryRecord[];
  products: Product[];
  sites: Site[];
  items: ItemRecord[];
  categoryTree: CategoryNode[];
  categoriesById: Map<string, CategoryNode>;
  productsById: Map<string, ProductEntry>;
  productEntries: ProductEntry[];
  sitesById: Map<string, SiteEntry>;
  siteEntries: SiteEntry[];
  sidebar: {
    categoryTree: SidebarCategoryNode[];
    sites: SidebarSiteItem[];
  };
}

export interface RawContentInput {
  categories: Array<{ filePath: string; raw: string }>;
  products: Array<{ filePath: string; raw: string }>;
  sites: Array<{ filePath: string; raw: string }>;
  items: Array<{ filePath: string; raw: string }>;
}

export interface BuildCatalogOptions {
  resolveAsset?: (sourcePath: string, relativeImagePath: string) => ResolvedAsset;
}

function sortByOrderThenName<T extends { order: number; name: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'zh-CN'));
}

function normalizeItemSectionEntry(
  rawEntry: ItemSectionEntry,
  productSectionMap: Map<string, ProductSection>,
  fallbackUrl: string | undefined,
  fallbackStatus: 'active' | 'todo',
  contextLabel: string,
): ResolvedItemSection {
  const id = typeof rawEntry === 'string' ? rawEntry : rawEntry.id;
  const prodSec = productSectionMap.get(id);
  if (!prodSec) {
    throw new Error(
      `${contextLabel} references unknown section "${id}". Allowed: ${[...productSectionMap.keys()].join(', ') || '(none)'}`,
    );
  }
  if (typeof rawEntry === 'string') {
    return {
      id,
      name: prodSec.name,
      url: fallbackUrl,
      status: fallbackStatus,
    };
  }
  return {
    id,
    name: prodSec.name,
    url: rawEntry.url ?? fallbackUrl,
    note: rawEntry.note,
    status: rawEntry.status ?? fallbackStatus,
  };
}

function resolveCoLocatedImage(
  img: ImageExample,
  contextLabel: string,
  sourcePath: string,
  siteMap: Map<string, Site>,
  resolveAsset: (sourcePath: string, rel: string) => ResolvedAsset,
  resolvedSections: ResolvedItemSection[],
  fallbackUrl?: string,
): ResolvedExampleImage {
  if (img.siteId && !siteMap.has(img.siteId)) {
    throw new Error(`${contextLabel} image references missing siteId "${img.siteId}"`);
  }

  const matchedSection = img.section
    ? resolvedSections.find((s) => s.id === img.section)
    : undefined;

  const asset = resolveAsset(sourcePath, img.src);
  return {
    src: asset.src,
    width: asset.width,
    height: asset.height,
    caption: img.caption,
    section: img.section,
    featured: img.featured ?? true,
    targetUrl: img.targetUrl ?? matchedSection?.url ?? fallbackUrl,
    site: img.siteId ? siteMap.get(img.siteId) : undefined,
  };
}

export function buildCatalog(
  raw: RawContentInput,
  options: BuildCatalogOptions = {},
): Catalog {
  const resolveAsset =
    options.resolveAsset ??
    ((sourcePath, rel) => ({
      src: posix.normalize(posix.join(posix.dirname(sourcePath), rel)),
    }));

  // 1. Parse content files
  const categories: CategoryRecord[] = raw.categories.map(({ filePath, raw: text }) => {
    if (filePath.endsWith('.md')) {
      const doc = parseMarkdownDocument(text, filePath);
      const parsed = CategorySchema.parse(doc.frontmatter);
      return { ...parsed, bodyHtml: doc.bodyHtml, sourcePath: filePath };
    }
    const parsed = CategorySchema.parse(parseYaml(text));
    return { ...parsed, bodyHtml: '', sourcePath: filePath };
  });

  const products: Product[] = raw.products.map(({ filePath, raw: text }) => {
    const doc = parseMarkdownDocument(text, filePath);
    const parsed = ProductFrontmatterSchema.parse(doc.frontmatter);
    return {
      ...parsed,
      body: doc.body,
      bodyHtml: doc.bodyHtml,
      sourcePath: filePath,
    };
  });

  const sites: Site[] = raw.sites.map(({ filePath, raw: text }) => {
    const doc = parseMarkdownDocument(text, filePath);
    const parsed = SiteFrontmatterSchema.parse(doc.frontmatter);
    return {
      ...parsed,
      body: doc.body,
      bodyHtml: doc.bodyHtml,
      sourcePath: filePath,
    };
  });

  const items: ItemRecord[] = raw.items.map(({ filePath, raw: text }) => {
    const parsed = ItemSchema.parse(parseYaml(text));
    const pathMatch = filePath.match(
      /\/src\/content\/items\/([^/]+)\/(?:([^/]+)\/item\.yaml|([^/]+)\.yaml)$/,
    );
    if (pathMatch) {
      const pathProductId = pathMatch[1];
      const pathSiteId = pathMatch[2] ?? pathMatch[3];
      if (pathProductId !== parsed.productId || pathSiteId !== parsed.siteId) {
        throw new Error(
          `Item path "${filePath}" does not match productId="${parsed.productId}" and siteId="${parsed.siteId}"`,
        );
      }
    }
    return { ...parsed, sourcePath: filePath };
  });

  // 2. Unique ID checks
  const categoryMap = new Map<string, CategoryRecord>();
  for (const cat of categories) {
    if (categoryMap.has(cat.id)) {
      throw new Error(`Duplicate category id: "${cat.id}" (in ${cat.sourcePath})`);
    }
    categoryMap.set(cat.id, cat);
  }

  const productMap = new Map<string, Product>();
  const productSectionMaps = new Map<string, Map<string, ProductSection>>();
  for (const prod of products) {
    if (productMap.has(prod.id)) {
      throw new Error(`Duplicate product id: "${prod.id}" (in ${prod.sourcePath})`);
    }
    const secMap = new Map<string, ProductSection>();
    for (const sec of prod.sections ?? []) {
      if (secMap.has(sec.id)) {
        throw new Error(`Duplicate section id "${sec.id}" in product "${prod.id}"`);
      }
      secMap.set(sec.id, sec);
    }
    productMap.set(prod.id, prod);
    productSectionMaps.set(prod.id, secMap);
  }

  const siteMap = new Map<string, Site>();
  for (const site of sites) {
    if (siteMap.has(site.id)) {
      throw new Error(`Duplicate site id: "${site.id}" (in ${site.sourcePath})`);
    }
    siteMap.set(site.id, site);
  }

  // 3. Category parent existence & cycle detection
  for (const cat of categories) {
    if (cat.parent !== null) {
      if (cat.parent === cat.id) {
        throw new Error(`Category "${cat.id}" cannot have itself as parent`);
      }
      if (!categoryMap.has(cat.parent)) {
        throw new Error(`Category "${cat.id}" references missing parent "${cat.parent}"`);
      }
    }
  }

  const visitState = new Map<string, 'visiting' | 'visited'>();
  const detectCycle = (catId: string, trail: string[]) => {
    const state = visitState.get(catId);
    if (state === 'visited') return;
    if (state === 'visiting') {
      const cycleStart = trail.indexOf(catId);
      const cyclePath = [...trail.slice(cycleStart), catId].join(' -> ');
      throw new Error(`Circular category parent reference detected: ${cyclePath}`);
    }
    visitState.set(catId, 'visiting');
    const cat = categoryMap.get(catId)!;
    if (cat.parent !== null) {
      detectCycle(cat.parent, [...trail, catId]);
    }
    visitState.set(catId, 'visited');
  };
  for (const cat of categories) {
    detectCycle(cat.id, []);
  }

  // 4. Product -> Category referential integrity & product-level images
  const resolvedProductImages = new Map<string, ResolvedExampleImage[]>();
  for (const prod of products) {
    if (!categoryMap.has(prod.categoryId)) {
      throw new Error(
        `Product "${prod.id}" references missing categoryId "${prod.categoryId}"`,
      );
    }
    const secMap = productSectionMaps.get(prod.id)!;
    const imgs = (prod.images ?? []).map((img) => {
      if (img.section && !secMap.has(img.section)) {
        throw new Error(
          `Product "${prod.id}" image references unknown section "${img.section}"`,
        );
      }
      const resolved = resolveCoLocatedImage(
        img,
        `Product "${prod.id}"`,
        prod.sourcePath,
        siteMap,
        resolveAsset,
        [],
      );
      return { ...resolved, product: prod };
    });
    resolvedProductImages.set(prod.id, imgs);
  }

  // 5. Item -> Product & Site referential integrity + section validation + images
  const itemPairKeys = new Set<string>();
  const resolvedItemImages = new Map<string, ResolvedExampleImage[]>();
  const resolvedItemSections = new Map<string, ResolvedItemSection[]>();

  for (const item of items) {
    const prod = productMap.get(item.productId);
    if (!prod) {
      throw new Error(`Item "${item.sourcePath}" references missing productId "${item.productId}"`);
    }
    const site = siteMap.get(item.siteId);
    if (!site) {
      throw new Error(
        `Item "${item.sourcePath}" for product "${item.productId}" references missing siteId "${item.siteId}"`,
      );
    }
    const pairKey = `${item.productId}::${item.siteId}`;
    if (itemPairKeys.has(pairKey)) {
      throw new Error(
        `Duplicate item for product "${item.productId}" and site "${item.siteId}"`,
      );
    }
    itemPairKeys.add(pairKey);

    const prodSecMap = productSectionMaps.get(prod.id)!;
    const itemStatus = item.status ?? 'active';
    const seenSecIds = new Set<string>();
    const sections: ResolvedItemSection[] = [];

    for (const rawSec of item.sections ?? []) {
      const normalized = normalizeItemSectionEntry(
        rawSec,
        prodSecMap,
        item.url,
        itemStatus,
        `Item (${item.productId}, ${item.siteId})`,
      );
      if (seenSecIds.has(normalized.id)) {
        throw new Error(
          `Item (${item.productId}, ${item.siteId}) lists duplicate section "${normalized.id}"`,
        );
      }
      seenSecIds.add(normalized.id);
      sections.push(normalized);
    }
    resolvedItemSections.set(pairKey, sections);

    const imgs = (item.images ?? []).map((img) => {
      if (prodSecMap.size > 0) {
        if (!img.section) {
          throw new Error(
            `Item (${item.productId}, ${item.siteId}) image "${img.src}" must specify "section" because product "${prod.id}" defines sub-sections`,
          );
        }
        if (!prodSecMap.has(img.section)) {
          throw new Error(
            `Item (${item.productId}, ${item.siteId}) image "${img.src}" references unknown section "${img.section}"`,
          );
        }
        if (sections.length > 0 && !seenSecIds.has(img.section)) {
          throw new Error(
            `Item (${item.productId}, ${item.siteId}) image "${img.src}" uses section "${img.section}", which is not listed in item.sections`,
          );
        }
      } else if (img.section) {
        throw new Error(
          `Item (${item.productId}, ${item.siteId}) image "${img.src}" specifies section "${img.section}", but product "${prod.id}" has no sub-sections`,
        );
      }

      const resolved = resolveCoLocatedImage(
        img,
        `Item (${item.productId}, ${item.siteId})`,
        item.sourcePath,
        siteMap,
        resolveAsset,
        sections,
        item.url,
      );
      return {
        ...resolved,
        site: resolved.site ?? site,
        product: prod,
      };
    });
    resolvedItemImages.set(pairKey, imgs);
  }

  // 6. Build category breadcrumbs
  const breadcrumbsByCatId = new Map<string, CategoryRecord[]>();
  const getBreadcrumbs = (catId: string): CategoryRecord[] => {
    const cached = breadcrumbsByCatId.get(catId);
    if (cached) return cached;
    const cat = categoryMap.get(catId)!;
    const chain = cat.parent ? [...getBreadcrumbs(cat.parent), cat] : [cat];
    breadcrumbsByCatId.set(catId, chain);
    return chain;
  };
  for (const cat of categories) {
    getBreadcrumbs(cat.id);
  }

  // 7. Build forward product entries
  const itemsByProductId = new Map<string, ItemRecord[]>();
  for (const item of items) {
    const list = itemsByProductId.get(item.productId) ?? [];
    list.push(item);
    itemsByProductId.set(item.productId, list);
  }

  const productsById = new Map<string, ProductEntry>();
  for (const prod of sortByOrderThenName(products)) {
    const category = categoryMap.get(prod.categoryId)!;
    const breadcrumbs = breadcrumbsByCatId.get(prod.categoryId)!;
    const rawItems = itemsByProductId.get(prod.id) ?? [];

    const enrichedItems: ProductItemEntry[] = rawItems
      .map((item) => {
        const site = siteMap.get(item.siteId)!;
        const pairKey = `${item.productId}::${item.siteId}`;
        const allImages = resolvedItemImages.get(pairKey) ?? [];
        const featuredImages = allImages.filter((img) => img.featured);
        const resolvedSections = resolvedItemSections.get(pairKey) ?? [];
        return {
          item,
          site,
          isPortal: item.mode === 'portal',
          featuredImages,
          allImages,
          resolvedSections,
        };
      })
      .sort(
        (a, b) =>
          a.site.order - b.site.order || a.site.name.localeCompare(b.site.name, 'zh-CN'),
      );

    const portalItems = enrichedItems.filter((e) => e.isPortal);
    const standardItems = enrichedItems.filter((e) => !e.isPortal);
    const prodImgs = (resolvedProductImages.get(prod.id) ?? []).filter((img) => img.featured);

    const sections: ProductSectionView[] = (prod.sections ?? []).map((sec) => {
      const secFeaturedImages: ResolvedExampleImage[] = [
        ...prodImgs.filter((img) => img.section === sec.id),
      ];
      const showcasedSiteIds = new Set<string>();

      for (const entry of standardItems) {
        if (entry.item.display === 'reference') continue;
        const imgs = entry.featuredImages.filter((img) => img.section === sec.id);
        if (imgs.length > 0) {
          secFeaturedImages.push(...imgs);
          showcasedSiteIds.add(entry.site.id);
        }
      }

      const otherSources: ProductReferenceRow[] = [];
      for (const entry of standardItems) {
        if (showcasedSiteIds.has(entry.site.id)) continue;
        const matchedSec = entry.resolvedSections.find((s) => s.id === sec.id);
        if (!matchedSec) continue;
        otherSources.push({
          site: entry.site,
          item: entry.item,
          url: matchedSec.url ?? entry.item.url,
          note: matchedSec.note ?? entry.item.notes,
          status: matchedSec.status,
        });
      }

      return {
        section: sec,
        descriptionHtml: sec.description ? renderMarkdown(sec.description) : undefined,
        featuredImages: secFeaturedImages,
        otherSources,
      };
    });

    // Product-level featured images & other sources (for products without sub-sections)
    const productFeaturedImages: ResolvedExampleImage[] = [...prodImgs];
    const showcasedProductSiteIds = new Set<string>();
    if ((prod.sections ?? []).length === 0) {
      for (const entry of standardItems) {
        if (entry.item.display === 'reference') continue;
        if (entry.featuredImages.length > 0) {
          productFeaturedImages.push(...entry.featuredImages);
          showcasedProductSiteIds.add(entry.site.id);
        }
      }
    }

    const otherProductSources: ProductReferenceRow[] =
      (prod.sections ?? []).length === 0
        ? standardItems
            .filter((entry) => !showcasedProductSiteIds.has(entry.site.id))
            .map((entry) => ({
              site: entry.site,
              item: entry.item,
              url: entry.item.url,
              note: entry.item.notes,
              status: entry.item.status ?? 'active',
            }))
        : [];

    productsById.set(prod.id, {
      product: prod,
      category,
      breadcrumbs,
      items: enrichedItems,
      sections,
      featuredImages: productFeaturedImages,
      otherSources: otherProductSources,
      portalItems,
    });
  }

  // 8. Build category tree
  const childrenByParent = new Map<string | null, CategoryRecord[]>();
  for (const cat of categories) {
    const list = childrenByParent.get(cat.parent) ?? [];
    list.push(cat);
    childrenByParent.set(cat.parent, list);
  }

  const productsByCategoryId = new Map<string, ProductEntry[]>();
  for (const entry of productsById.values()) {
    const list = productsByCategoryId.get(entry.product.categoryId) ?? [];
    list.push(entry);
    productsByCategoryId.set(entry.product.categoryId, list);
  }

  const categoriesById = new Map<string, CategoryNode>();
  const categoryPreOrderIds: string[] = [];
  const orderedProductEntries: ProductEntry[] = [];

  const buildNode = (cat: CategoryRecord): CategoryNode => {
    categoryPreOrderIds.push(cat.id);
    const childCats = sortByOrderThenName(childrenByParent.get(cat.id) ?? []);
    const directProducts = productsByCategoryId.get(cat.id) ?? [];
    orderedProductEntries.push(...directProducts);
    const childNodes = childCats.map(buildNode);
    const totalProductCount =
      directProducts.length +
      childNodes.reduce((sum, child) => sum + child.totalProductCount, 0);

    const node: CategoryNode = {
      category: cat,
      breadcrumbs: breadcrumbsByCatId.get(cat.id)!,
      children: childNodes,
      products: directProducts,
      directProductCount: directProducts.length,
      totalProductCount,
    };
    categoriesById.set(cat.id, node);
    return node;
  };

  const rootCats = sortByOrderThenName(childrenByParent.get(null) ?? []);
  const categoryTree = rootCats.map(buildNode);

  const categoryPreOrderIndex = new Map<string, number>();
  categoryPreOrderIds.forEach((id, idx) => categoryPreOrderIndex.set(id, idx));

  // 9. Build reverse site entries
  const itemsBySiteId = new Map<string, ItemRecord[]>();
  for (const item of items) {
    const list = itemsBySiteId.get(item.siteId) ?? [];
    list.push(item);
    itemsBySiteId.set(item.siteId, list);
  }

  const sortedSites = sortByOrderThenName(sites);
  const sitesById = new Map<string, SiteEntry>();
  const siteEntries: SiteEntry[] = [];

  for (const site of sortedSites) {
    const rawItems = itemsBySiteId.get(site.id) ?? [];
    const siteItems = rawItems.map((item) => {
      const prod = productMap.get(item.productId)!;
      const cat = categoryMap.get(prod.categoryId)!;
      return { item, product: prod, category: cat };
    });

    const groupMap = new Map<string, SiteCategoryGroup>();
    for (const { item, product, category } of siteItems) {
      let group = groupMap.get(category.id);
      if (!group) {
        group = {
          category,
          breadcrumbs: breadcrumbsByCatId.get(category.id)!,
          products: [],
        };
        groupMap.set(category.id, group);
      }
      const pairKey = `${item.productId}::${item.siteId}`;
      const allImages = resolvedItemImages.get(pairKey) ?? [];
      const featuredImages = allImages.filter((img) => img.featured);
      const resolvedSections = resolvedItemSections.get(pairKey) ?? [];

      group.products.push({
        product,
        category,
        breadcrumbs: breadcrumbsByCatId.get(category.id)!,
        item,
        isPortal: item.mode === 'portal',
        featuredImages,
        resolvedSections,
      });
    }

    const categoryGroups = [...groupMap.values()]
      .sort(
        (a, b) =>
          (categoryPreOrderIndex.get(a.category.id) ?? 0) -
          (categoryPreOrderIndex.get(b.category.id) ?? 0),
      )
      .map((group) => ({
        ...group,
        products: [...group.products].sort(
          (a, b) =>
            a.product.order - b.product.order ||
            a.product.name.localeCompare(b.product.name, 'zh-CN'),
        ),
      }));

    const entry: SiteEntry = {
      site,
      items: siteItems,
      categoryGroups,
    };
    sitesById.set(site.id, entry);
    siteEntries.push(entry);
  }

  // 10. Build sidebar data
  const toSidebarCategory = (node: CategoryNode): SidebarCategoryNode => ({
    id: node.category.id,
    name: node.category.name,
    children: node.children.map(toSidebarCategory),
    products: node.products.map((p) => ({
      id: p.product.id,
      name: p.product.name,
      sectionCount: p.sections.length,
      itemCount: p.items.length,
    })),
  });

  return {
    categories,
    products,
    sites: sortedSites,
    items,
    categoryTree,
    categoriesById,
    productsById,
    productEntries: orderedProductEntries,
    sitesById,
    siteEntries,
    sidebar: {
      categoryTree: categoryTree.map(toSidebarCategory),
      sites: siteEntries.map((s) => ({
        id: s.site.id,
        name: s.site.name,
        status: s.site.status ?? 'active',
        itemCount: s.items.length,
      })),
    },
  };
}
