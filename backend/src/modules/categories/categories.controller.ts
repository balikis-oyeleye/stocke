import { Request, Response } from "express";
import { responseHandler } from "../../helpers/response-handler";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import type { ValidatedQueryRequest } from "../../types/request";
import { categoriesQuerySchema } from "./categories.schema";
import {
  getCategoriesList,
  getCategoryByIdService,
} from "./categories.service";

export const getCategories = async (
  req: ValidatedQueryRequest<typeof categoriesQuerySchema>,
  res: Response,
) => {
  const categories = await getCategoriesList(req.query);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Categories fetched successfully",
    { data: categories },
  );
};

export const getCategoryById = async (req: Request<{ id: string }>, res: Response) => {
  const category = await getCategoryByIdService(req.params.id);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Category fetched successfully",
    { data: category },
  );
};
