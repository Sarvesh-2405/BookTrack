const { z } = require('zod');

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(60),
});

module.exports = { categorySchema };
