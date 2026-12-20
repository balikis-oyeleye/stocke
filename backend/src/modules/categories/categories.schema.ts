import { z } from "zod";

export const categoriesQuerySchema = z.strictObject({
  search: z.string().trim().min(1, "Search cannot be empty").optional(),
});
