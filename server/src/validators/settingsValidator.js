const { z } = require('zod');

const updateSettingsSchema = z.object({
  shopName: z.string().trim().min(2, 'Shop name must be at least 2 characters').max(120).optional(),
  sellerName: z.string().trim().min(2, 'Seller name must be at least 2 characters').max(100).optional(),
  contactNumber: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(250).optional().nullable(),
  currency: z.string().trim().min(1).max(10).optional(),
  defaultLowStockThreshold: z.coerce.number().int().min(0).max(1000).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128).optional(),
});

module.exports = { updateSettingsSchema };
