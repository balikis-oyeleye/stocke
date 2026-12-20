import express from "express";
import { getCategories, getCategoryById } from "./categories.controller";
import {
  validateParamsSchema,
  validateQuerySchema,
} from "../../middlewares/validate-request-schema";
import { categoriesQuerySchema, categoryIdParamsSchema } from "./categories.schema";

export const categoriesRouter = express.Router();

categoriesRouter.get("/:id", validateParamsSchema(categoryIdParamsSchema), getCategoryById);

categoriesRouter.get("/", validateQuerySchema(categoriesQuerySchema), getCategories);
