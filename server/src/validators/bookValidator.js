const { z } = require('zod');

const variantInputSchema = z.object({
  id: z.string().uuid().optional(),
  language: z.string().trim().min(1, 'Language is required').max(40),
  edition: z.string().trim().max(80).optional().nullable().or(z.literal('')),
  isbn: z.string().trim().max(40).optional().nullable().or(z.literal('')),
  sku: z.string().trim().max(40).optional().nullable().or(z.literal('')),
  sellingPrice: z.coerce.number().positive('Selling price must be greater than 0'),
  purchaseCost: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
    z.number().nonnegative('Purchase cost cannot be negative').nullable().optional()
  ),
  stockQuantity: z.coerce.number().int().min(0, 'Stock quantity cannot be negative').optional(),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000).optional().default(5),
});

const updateVariantSchema = z.object({
  language: z.string().trim().min(1).max(40).optional(),
  edition: z.string().trim().max(80).optional().nullable().or(z.literal('')),
  isbn: z.string().trim().max(40).optional().nullable().or(z.literal('')),
  sku: z.string().trim().max(40).optional().nullable().or(z.literal('')),
  sellingPrice: z.coerce.number().positive('Selling price must be greater than 0').optional(),
  purchaseCost: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
    z.number().nonnegative().nullable().optional()
  ),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000).optional(),
  isArchived: z.boolean().optional(),
});

const stockUpdateSchema = z.object({
  mode: z.enum(['add', 'subtract', 'set']),
  quantity: z.coerce.number().int().min(0, 'Quantity cannot be negative'),
  notes: z.string().trim().max(250).optional().nullable().or(z.literal('')),
});

module.exports = {
  variantInputSchema,
  updateVariantSchema,
  stockUpdateSchema,
};
