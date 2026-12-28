import { z } from "zod";
import { Types } from "mongoose";

const decimalPriceSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => {
    try {
      const decimal = Types.Decimal128.fromString(value);
      const decimalText = decimal.toString();
      if (["Infinity", "-Infinity", "NaN"].includes(decimalText)) return false;
      if (!decimalText.startsWith("-")) return true;

      const coefficient = decimalText.slice(1).toLowerCase().split("e")[0];
      return !Array.from(coefficient).some((digit) => digit >= "1" && digit <= "9");
    } catch {
      return false;
    }
  }, "Price must be non-negative");

const categoryIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid category ID");

const quantityBoundSchema = z.string().trim().min(1).transform(Number).pipe(z.number());

const quantitySchema = z
  .union([z.number(), z.string().trim().regex(/^\d+$/).transform(Number)])
  .pipe(z.number().int().nonnegative());

export const createProductSchema = z.object({
  name: z.string().trim().min(1, "Name cannot be empty"),
  description: z.string().trim().min(1, "Description cannot be empty"),
  image: z.never().optional(),
  price: decimalPriceSchema,
  quantity: quantitySchema,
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
