import { z } from 'zod';

const HttpUrlSchema = z
  .url()
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must use http:// or https://' },
  );

const SlugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9-]+$/, 'ID must contain only lowercase letters, numbers, and hyphens');

const RelativeImagePathSchema = z
  .string()
  .min(1)
  .refine((val) => val.startsWith('./') || val.startsWith('../'), {
    message: 'Co-located image src must be a relative path starting with ./ or ../',
  });

export const ImageExampleSchema = z.object({
  src: RelativeImagePathSchema,
  caption: z.string().optional(),
  section: SlugSchema.optional(),
  featured: z.boolean().optional(),
  siteId: SlugSchema.optional(),
  targetUrl: HttpUrlSchema.optional(),
});

export const CategorySchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  parent: SlugSchema.nullable(),
  order: z.number().int(),
  description: z.string().optional(),
});

export const ProductSectionSchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  description: z.string().optional(),
  emptyImageTodo: z.string().optional(),
});

export const ProductFrontmatterSchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  categoryId: SlugSchema,
  order: z.number().int(),
  summary: z.string().min(1).optional(),
  sections: z.array(ProductSectionSchema).min(1).optional(),
  images: z.array(ImageExampleSchema).optional(),
});

export const SiteFrontmatterSchema = z
  .object({
    id: SlugSchema,
    name: z.string().min(1),
    url: HttpUrlSchema.optional(),
    status: z.enum(['active', 'todo']).optional(),
    order: z.number().int(),
    summary: z.string().min(1).optional(),
    tags: z.array(z.string().min(1)).optional(),
  })
  .superRefine((val, ctx) => {
    if ((val.status ?? 'active') === 'active' && !val.url) {
      ctx.addIssue({
        code: 'custom',
        path: ['url'],
        message: 'Active site must define a valid url',
      });
    }
  });

export const ItemSectionEntrySchema = z.union([
  SlugSchema,
  z.object({
    id: SlugSchema,
    url: HttpUrlSchema.optional(),
    note: z.string().min(1).optional(),
    status: z.enum(['active', 'todo']).optional(),
  }),
]);

export const ItemSchema = z
  .object({
    productId: SlugSchema,
    siteId: SlugSchema,
    url: HttpUrlSchema.optional(),
    status: z.enum(['active', 'todo']).optional(),
    mode: z.enum(['standard', 'portal']).optional(),
    display: z.enum(['gallery', 'reference']).optional(),
    notes: z.string().optional(),
    sections: z.array(ItemSectionEntrySchema).min(1).optional(),
    images: z.array(ImageExampleSchema).optional(),
  })
  .superRefine((val, ctx) => {
    const hasUrl = Boolean(val.url);
    const hasSectionUrl = Boolean(
      val.sections?.some((s) => typeof s !== 'string' && Boolean(s.url)),
    );
    if ((val.status ?? 'active') === 'active' && !hasUrl && !hasSectionUrl) {
      ctx.addIssue({
        code: 'custom',
        path: ['url'],
        message: 'Active item must define a valid url or section url (or set status: "todo")',
      });
    }
    if (val.mode === 'portal' && val.display === 'gallery') {
      ctx.addIssue({
        code: 'custom',
        path: ['display'],
        message: 'Portal items cannot force display: "gallery"',
      });
    }
    if (val.mode === 'portal' && val.sections && val.sections.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['sections'],
        message: 'Portal items should not enumerate sub-sections',
      });
    }
  });

export type ImageExample = z.infer<typeof ImageExampleSchema>;
export type Category = z.infer<typeof CategorySchema>;
export type ProductSection = z.infer<typeof ProductSectionSchema>;
export type ProductFrontmatter = z.infer<typeof ProductFrontmatterSchema>;
export type SiteFrontmatter = z.infer<typeof SiteFrontmatterSchema>;
export type ItemSectionEntry = z.infer<typeof ItemSectionEntrySchema>;
export type Item = z.infer<typeof ItemSchema>;
