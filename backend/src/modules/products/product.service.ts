import mongoose from "mongoose";
import type { z } from "zod";
import { Category } from "../categories/categories.model";
import type { AuthenticatedUser } from "../../types/express";
import { AppError } from "../../utils/error";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { Product } from "./products.model";
import type { createProductSchema } from "./products.schema";

export const createProductService = async (
  payload: z.infer<typeof createProductSchema>,
  sellerId?: AuthenticatedUser["_id"],
) => {
  if (!sellerId) {
    throw new AppError(
      "Authentication required",
      HTTP_STATUS_CODE.UNAUTHORIZED,
    );
  }

  if (!mongoose.isValidObjectId(payload.category_id)) {
    throw new AppError("Invalid category ID", HTTP_STATUS_CODE.BAD_REQUEST);
  }

  const categoryExists = await Category.exists({ _id: payload.category_id });

  if (!categoryExists) {
    throw new AppError("Category not found", HTTP_STATUS_CODE.NOT_FOUND);
  }

  return Product.create({ ...payload, seller_id: sellerId });
};
