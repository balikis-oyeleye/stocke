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

const categoryIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid category ID");

const quantityBoundSchema = z.string().trim().min(1).transform(Number).pipe(z.number());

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

export const productListQuerySchema = z
  .strictObject({
    sort: z.enum(["name", "price", "quantity"]).optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
    category: z
      .union([categoryIdSchema, z.array(categoryIdSchema).nonempty()])
      .transform((value) => (Array.isArray(value) ? value : [value]))
      .optional(),
    minPrice: decimalPriceSchema.optional(),
    maxPrice: decimalPriceSchema.optional(),
    minQuantity: quantityBoundSchema.optional(),
    maxQuantity: quantityBoundSchema.optional(),
  })
  .refine((query) => !query.sortOrder || !!query.sort, {
    path: ["sortOrder"],
    message: "sortOrder requires sort",
  });
