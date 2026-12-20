import { z } from "zod";

export const categoriesQuerySchema = z.strictObject({
  search: z
    .string()
    .trim()
    .min(1, "Search cannot be empty")
    .max(100, "Search cannot exceed 100 characters")
    .optional(),
});

export const categoryIdParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid category ID"),
});
