import express from "express";
import {
  createProduct,
  deleteProduct,
  getCustomerProduct,
  getCustomerProductList,
  getProduct,
  getProductList,
  updateProduct,
} from "./products.controller";
import { protectedRoutes } from "../../middlewares/auth";
import { authorizeUser } from "../../middlewares/authorize-permission";
import { upload } from "../../middlewares/multer";
import {
  validateParamsSchema,
  validateQuerySchema,
  validateRequestSchema,
} from "../../middlewares/validate-request-schema";
import {
  createProductSchema,
  productIdParamsSchema,
  productListQuerySchema,
  updateProductSchema,
} from "./products.schema";

export const productRouter = express.Router();

productRouter.post(
  "/",
  protectedRoutes,
  authorizeUser("product:create"),
  upload.single("image"),
  validateRequestSchema(createProductSchema),
  createProduct,
);
productRouter.get(
  "/",
  protectedRoutes,
  authorizeUser("product:read"),
  validateQuerySchema(productListQuerySchema),
  getProductList,
);
productRouter.get(
  "/customer",
  protectedRoutes,
  authorizeUser("product:customer-read"),
  validateQuerySchema(productListQuerySchema),
  getCustomerProductList,
);
productRouter.get(
  "/customer/:id",
  protectedRoutes,
  authorizeUser("product:customer-read"),
  getCustomerProduct,
);
productRouter.get(
  "/:id",
  protectedRoutes,
  authorizeUser("product:read"),
  validateParamsSchema(productIdParamsSchema),
  getProduct,
);
productRouter.patch(
  "/:id",
  protectedRoutes,
  authorizeUser("product:update"),
  upload.single("image"),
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
