import mongoose from "mongoose";
import { Category } from "./categories.model";
import { categoriesQuerySchema } from "./categories.schema";
import { z } from "zod";
import { AppError } from "../../utils/error";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";

export const getCategoriesList = async (
  payload: z.infer<typeof categoriesQuerySchema>,
) => {
  const search = payload.search ? RegExp.escape(payload.search) : undefined;
  const categories = await Category.find(
    search
      ? { name: mongoose.trusted({ $regex: search, $options: "i" }) }
      : {},
  ).sort({ name: 1 });

  return categories;
};

export const getCategoryByIdService = async (id: string) => {
  const category = await Category.findById(id);

  if (!category) {
    throw new AppError("Category not found", HTTP_STATUS_CODE.NOT_FOUND);
  }

  return category;
};
