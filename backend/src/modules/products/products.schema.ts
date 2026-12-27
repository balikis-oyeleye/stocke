import { z } from "zod";
import { Types } from "mongoose";

const decimalPriceSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => {
    try {
      const decimal = Types.Decimal128.fromString(value);
      return !["Infinity", "-Infinity", "NaN"].includes(decimal.toString());
    } catch {
      return false;
    }
  }, "Invalid price");

export const createProductSchema = z.object({
  name: z.string().trim(),
  description: z.string().trim(),
  image: z.string().trim(),
  price: z.union([decimalPriceSchema, z.number()]),
  quantity: z.number(),
  category_id: z.string().trim(),
});

export const updateProductSchema = createProductSchema.partial();

export const productIdParamsSchema = z.object({
  id: z.string().trim(),
});
