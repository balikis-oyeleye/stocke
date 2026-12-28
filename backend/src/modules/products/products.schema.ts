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
      return !Array.from(coefficient).some(
        (digit) => digit >= "1" && digit <= "9",
      );
    } catch {
      return false;
    }
  }, "Price must be non-negative");

const categoryIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid category ID");

const quantityBoundSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, "Quantity must be a non-negative integer")
  .transform(Number)
  .pipe(z.number().int().nonnegative());

const isAscendingPriceRange = (minimum: string, maximum: string) => {
  const toComparable = (value: string) => {
    const [mantissa, power = "0"] = Types.Decimal128.fromString(value)
      .toString()
      .toLowerCase()
      .split("e");
    const unsigned =
      mantissa.startsWith("-") || mantissa.startsWith("+")
        ? mantissa.slice(1)
        : mantissa;
    const decimalPoint = unsigned.indexOf(".");
    const decimalPlaces =
      decimalPoint === -1 ? 0 : unsigned.length - decimalPoint - 1;
    const digits = BigInt(unsigned.replace(".", "")).toString();
    return { digits, magnitude: digits.length + Number(power) - decimalPlaces };
  };

  const lower = toComparable(minimum);
  const upper = toComparable(maximum);
  if (lower.digits === "0") return true;
  if (upper.digits === "0") return false;
  if (lower.magnitude !== upper.magnitude) {
    return lower.magnitude < upper.magnitude;
  }

  const width = Math.max(lower.digits.length, upper.digits.length);
  return lower.digits.padEnd(width, "0") <= upper.digits.padEnd(width, "0");
};

const quantitySchema = z
  .union([z.number(), z.string().trim().regex(/^\d+$/).transform(Number)])
  .pipe(z.number().int().nonnegative());

const positiveIntegerQuerySchema = (maximum: number) =>
  z
    .string()
    .regex(/^[1-9]\d*$/, "Must be a positive integer")
    .transform(Number)
    .pipe(z.number().int().positive().max(maximum));

export const createProductSchema = z.object({
  name: z.string().trim().min(1, "Name cannot be empty"),
  description: z.string().trim().min(1, "Description cannot be empty"),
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
    page: positiveIntegerQuerySchema(1_000_000).default(1),
    limit: positiveIntegerQuerySchema(100).default(10),
    search: z
      .string()
      .trim()
      .min(1, "Search cannot be empty")
      .max(100, "Search cannot exceed 100 characters")
      .optional(),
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
  })
  .refine(
    (query) =>
      query.minQuantity === undefined ||
      query.maxQuantity === undefined ||
      query.minQuantity <= query.maxQuantity,
    {
      path: ["maxQuantity"],
      message: "maxQuantity must be at least minQuantity",
    },
  )
  .refine(
    (query) =>
      query.minPrice === undefined ||
      query.maxPrice === undefined ||
      isAscendingPriceRange(query.minPrice, query.maxPrice),
    { path: ["maxPrice"], message: "maxPrice must be at least minPrice" },
  );
