import mongoose from "mongoose";
import type { z } from "zod";
import { Category } from "../categories/categories.model";
import type { AuthenticatedUser } from "../../types/express";
import { AppError } from "../../utils/error";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { deleteImage, uploadImage } from "../../service/image-upload";
import { Product, type IProduct } from "./products.model";
import type {
  createProductSchema,
  productListQuerySchema,
  updateProductSchema,
} from "./products.schema";

type ProductListQuery = z.infer<typeof productListQuerySchema>;

const findProducts = async (
  query: ProductListQuery,
  sellerId?: AuthenticatedUser["_id"],
) => {
  const filter: mongoose.QueryFilter<IProduct> = {
    ...(sellerId && { seller_id: sellerId }),
  };

  if (query.search) {
    filter.name = mongoose.trusted({
      $regex: RegExp.escape(query.search),
      $options: "i",
    });
  }

  if (query.category) {
    filter.category_id = mongoose.trusted({ $in: query.category });
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = mongoose.trusted({
      ...(query.minPrice !== undefined && {
        $gte: mongoose.Types.Decimal128.fromString(query.minPrice),
      }),
      ...(query.maxPrice !== undefined && {
        $lte: mongoose.Types.Decimal128.fromString(query.maxPrice),
      }),
    });
  }

  if (query.minQuantity !== undefined || query.maxQuantity !== undefined) {
    filter.quantity = mongoose.trusted({
      ...(query.minQuantity !== undefined && { $gte: query.minQuantity }),
      ...(query.maxQuantity !== undefined && { $lte: query.maxQuantity }),
    });
  }

  const direction = query.sortOrder === "desc" ? -1 : 1;

  const sort: Record<string, 1 | -1> = query.sort
    ? { [query.sort]: direction, _id: direction }
    : { createdAt: -1, _id: -1 };

  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Product.countDocuments(filter),
  ]);

  return {
    products,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const createProductService = async (
  payload: z.infer<typeof createProductSchema>,
  sellerId?: AuthenticatedUser["_id"],
  image?: Express.Multer.File,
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

  const uploadedImage = image ? await uploadImage(image) : null;
  try {
    return await Product.create({
      ...payload,
      seller_id: sellerId,
      ...(uploadedImage && {
        image: uploadedImage.url,
        image_public_id: uploadedImage.publicId,
      }),
    });
  } catch (error) {
    if (uploadedImage) {
      try {
        await deleteImage(uploadedImage.publicId);
      } catch (cleanupError) {
        console.error("Failed to remove unsaved product image", cleanupError);
      }
    }
    throw error;
  }
};

export const getProductByIdService = async (
  id: string,
  sellerId?: AuthenticatedUser["_id"],
) => {
  if (!sellerId) {
    throw new AppError(
      "Authentication required",
      HTTP_STATUS_CODE.UNAUTHORIZED,
    );
  }

  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid product ID", HTTP_STATUS_CODE.BAD_REQUEST);
  }

  const product = await Product.findOne({ _id: id, seller_id: sellerId });
  if (!product) {
    throw new AppError("Product not found", HTTP_STATUS_CODE.NOT_FOUND);
  }

  return product;
};
export const getCustomerProductByIdService = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid product ID", HTTP_STATUS_CODE.BAD_REQUEST);
  }

  const product = await Product.findOne({ _id: id });
  if (!product) {
    throw new AppError("Product not found", HTTP_STATUS_CODE.NOT_FOUND);
  }

  return product;
};

export const getProductListService = async (
  query: ProductListQuery,
  sellerId?: AuthenticatedUser["_id"],
) => {
  if (!sellerId) {
    throw new AppError(
      "Authentication required",
      HTTP_STATUS_CODE.UNAUTHORIZED,
    );
  }

  return findProducts(query, sellerId);
};

export const getCustomerProductListService = async (query: ProductListQuery) =>
  findProducts(query);

export const updateProductService = async (
  id: string,
  payload: z.infer<typeof updateProductSchema>,
  sellerId?: AuthenticatedUser["_id"],
  image?: Express.Multer.File,
) => {
  if (!sellerId) {
    throw new AppError(
      "Authentication required",
      HTTP_STATUS_CODE.UNAUTHORIZED,
    );
  }

  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid product ID", HTTP_STATUS_CODE.BAD_REQUEST);
  }

  if (Object.keys(payload).length === 0 && !image) {
    throw new AppError(
      "No valid fields provided for update",
      HTTP_STATUS_CODE.BAD_REQUEST,
    );
  }

  if (payload.category_id !== undefined) {
    if (!mongoose.isValidObjectId(payload.category_id)) {
      throw new AppError("Invalid category ID", HTTP_STATUS_CODE.BAD_REQUEST);
    }

    const categoryExists = await Category.exists({ _id: payload.category_id });
    if (!categoryExists) {
      throw new AppError("Category not found", HTTP_STATUS_CODE.NOT_FOUND);
    }
  }

  const currentProduct = image
    ? await Product.findOne({ _id: id, seller_id: sellerId }).select(
        "+image_public_id",
      )
    : null;
  if (image && !currentProduct) {
    throw new AppError("Product not found", HTTP_STATUS_CODE.NOT_FOUND);
  }

  const uploadedImage = image ? await uploadImage(image) : null;
  let product;
  try {
    product = await Product.findOneAndUpdate(
      { _id: id, seller_id: sellerId },
      {
        $set: {
          ...payload,
          ...(uploadedImage && {
            image: uploadedImage.url,
            image_public_id: uploadedImage.publicId,
          }),
        },
      },
      { returnDocument: "after", runValidators: true },
    );
    if (!product) {
      throw new AppError("Product not found", HTTP_STATUS_CODE.NOT_FOUND);
    }
  } catch (error) {
    if (uploadedImage) {
      try {
        await deleteImage(uploadedImage.publicId);
      } catch (cleanupError) {
        console.error("Failed to remove unsaved product image", cleanupError);
      }
    }
    throw error;
  }

  if (currentProduct?.image_public_id) {
    try {
      await deleteImage(currentProduct.image_public_id);
    } catch (error) {
      console.error("Failed to remove previous product image", error);
    }
  }

  return product;
};
