const { z } = require('zod');

const voiceParseSchema = z.object({
  transcript: z.string().trim().min(1, 'Please speak or type a command').max(300),
  cartQuantities: z.record(z.string(), z.number().int().min(0)).optional().default({}),
});

module.exports = {
  voiceParseSchema,
};
