import express from "express";
import { getCategories, getCategoryById } from "./categories.controller";
import { validateQuerySchema } from "../../middlewares/validate-request-schema";
import { categoriesQuerySchema } from "./categories.schema";

export const categoriesRouter = express.Router();

categoriesRouter.get("/:id", getCategoryById);

categoriesRouter.get("/", validateQuerySchema(categoriesQuerySchema), getCategories);
