import express from "express";
import {
  createProduct,
  deleteProduct,
  getCustomerProductList,
  getProduct,
  getProductList,
  updateProduct,
} from "./products.controller";
import { protectedRoutes } from "../../middlewares/auth";
import { authorizeUser } from "../../middlewares/authorize-permission";
import {
  validateParamsSchema,
  validateRequestSchema,
} from "../../middlewares/validate-request-schema";
import {
  createProductSchema,
  productIdParamsSchema,
  updateProductSchema,
} from "./products.schema";

export const productRouter = express.Router();

productRouter.post(
  "/",
  protectedRoutes,
  authorizeUser("product:create"),
  validateRequestSchema(createProductSchema),
  createProduct,
);
productRouter.get(
  "/:id",
  protectedRoutes,
  authorizeUser("product:read"),
  validateParamsSchema(productIdParamsSchema),
  getProduct,
);
productRouter.get(
  "/",
  protectedRoutes,
  authorizeUser("product:read"),
  getProductList,
);
productRouter.get(
  "/customer",
  protectedRoutes,
  authorizeUser("product:customer-read"),
  getCustomerProductList,
);
productRouter.patch(
  "/:id",
  protectedRoutes,
  authorizeUser("product:update"),
  validateParamsSchema(productIdParamsSchema),
  validateRequestSchema(updateProductSchema),
  updateProduct,
);
productRouter.delete(
  "/:id",
  protectedRoutes,
  authorizeUser("product:delete"),
  validateParamsSchema(productIdParamsSchema),
  deleteProduct,
);
