import { Category } from "./categories.model";
import { categoriesQuerySchema } from "./categories.schema";
import { z } from "zod";

export const getCategoriesList = async (
  payload: z.infer<typeof categoriesQuerySchema>,
) => {
  const categories = await Category.find({
    name: { $regex: payload.search, $options: "i" },
  });

  return categories;
};

export const getCategoryByIdService = async (id: string) => {
  const category = await Category.findById(id);

  return category;
};
