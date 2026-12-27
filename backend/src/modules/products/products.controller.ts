import type { Request, Response } from "express";
import type {
  ValidatedRequest,
  ValidatedRequestWithParams,
} from "../../types/request";
import { createProductSchema, updateProductSchema } from "./products.schema";
import { createProductService } from "./product.service";
import { responseHandler } from "../../helpers/response-handler";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";

export const createProduct = async (
  req: ValidatedRequest<typeof createProductSchema>,
  res: Response,
) => {
  const product = await createProductService(req.body, req.user?._id);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.CREATED,
    "Product created successfully",
    { data: product },
  );
};

export const getProduct = async (
  _req: Request<{ id: string }>,
  _res: Response,
) => {};

export const getProductList = async (_req: Request, _res: Response) => {};
export const getCustomerProductList = async (
  _req: Request,
  _res: Response,
) => {};
export const updateProduct = async (
  _req: ValidatedRequestWithParams<{ id: string }, typeof updateProductSchema>,
  _res: Response,
) => {};
export const deleteProduct = async (
  _req: Request<{ id: string }>,
  _res: Response,
) => {};
