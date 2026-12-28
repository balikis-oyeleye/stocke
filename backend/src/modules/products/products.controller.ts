import type { Request, Response } from "express";
import type { z } from "zod";
import type {
  ValidatedRequest,
  ValidatedRequestWithParams,
} from "../../types/request";
import {
  createProductSchema,
  productListQuerySchema,
  updateProductSchema,
} from "./products.schema";
import {
  createProductService,
  getCustomerProductListService,
  getProductByIdService,
  getProductListService,
  updateProductService,
  getCustomerProductByIdService,
} from "./product.service";
import { responseHandler } from "../../helpers/response-handler";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";

export const createProduct = async (
  req: ValidatedRequest<typeof createProductSchema>,
  res: Response,
) => {
  const product = await createProductService(req.body, req.user?._id, req.file);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.CREATED,
    "Product created successfully",
    { data: product },
  );
};

export const getProduct = async (
  req: Request<{ id: string }>,
  res: Response,
) => {
  const product = await getProductByIdService(req.params.id, req.user?._id);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Product fetched successfully",
    { data: product },
  );
};

export const getCustomerProduct = async (
  req: Request<{ id: string }>,
  res: Response,
) => {
  const product = await getCustomerProductByIdService(req.params.id);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Product fetched successfully",
    { data: product },
  );
};

export const getProductList = async (
  req: Request,
  res: Response,
) => {
  const query = req.query as unknown as z.output<typeof productListQuerySchema>;
  const { products, pagination } = await getProductListService(
    query,
    req.user?._id,
  );

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Products fetched successfully",
    { data: products, pagination },
  );
};

export const getCustomerProductList = async (
  req: Request,
  res: Response,
) => {
  const query = req.query as unknown as z.output<typeof productListQuerySchema>;
  const { products, pagination } = await getCustomerProductListService(query);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Products fetched successfully",
    { data: products, pagination },
  );
};

export const updateProduct = async (
  req: ValidatedRequestWithParams<{ id: string }, typeof updateProductSchema>,
  res: Response,
) => {
  const product = await updateProductService(
    req.params.id,
    req.body,
    req.user?._id,
    req.file,
  );

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Product updated successfully",
    { data: product },
  );
};

export const deleteProduct = async (
  _req: Request<{ id: string }>,
  _res: Response,
) => {};
