const { z } = require('zod');

const createSaleSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().uuid('Invalid variant ID'),
        quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
      })
    )
    .min(1, 'Please add at least one book to the sale cart'),
  discount: z.coerce.number().min(0, 'Discount cannot be negative').optional().default(0),
  donation: z.coerce.number().min(0, 'Donation cannot be negative').optional().default(0),
  expectedSubtotal: z.coerce.number().min(0).optional(),
  soldByName: z.string().trim().max(120).optional().nullable().or(z.literal('')),
  customerName: z.string().trim().max(120).optional().nullable().or(z.literal('')),
  customerPhone: z.string().trim().max(30).optional().nullable().or(z.literal('')),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'OTHER']).default('CASH'),
  notes: z.string().trim().max(250).optional().nullable().or(z.literal('')),
});

const cancelSaleSchema = z.object({
  reason: z.string().trim().max(250).optional().nullable().or(z.literal('')),
});

const returnSaleSchema = z.object({
  reason: z.string().trim().max(250).optional().nullable().or(z.literal('')),
  items: z
    .array(
      z.object({
        saleItemId: z.string().uuid('Invalid sale item ID'),
        quantity: z.coerce.number().int().min(1, 'Return quantity must be at least 1'),
      })
    )
    .min(1, 'Select at least one item to return'),
});

module.exports = {
  createSaleSchema,
  cancelSaleSchema,
  returnSaleSchema,
};
