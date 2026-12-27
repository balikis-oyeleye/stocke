import type { Request, Response } from "express";
import type {
  ValidatedRequest,
  ValidatedRequestWithParams,
} from "../../types/request";
import { createProductSchema, updateProductSchema } from "./products.schema";

export const createProduct = async (
  _req: ValidatedRequest<typeof createProductSchema>,
  _res: Response,
) => {};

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
