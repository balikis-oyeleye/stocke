import express from "express";
import {
  createProduct,
  deleteProduct,
  getProduct,
  getProductList,
  updateProduct,
} from "./products.controller";
import { protectedRoutes } from "../../middlewares/auth";
import { authorizeUser } from "../../middlewares/authorize-permission";

export const productRouter = express.Router();

productRouter.post(
  "/",
  protectedRoutes,
  authorizeUser("product:create"),
  createProduct,
);
productRouter.get(
  "/:id",
  protectedRoutes,
  authorizeUser("product:read"),
  getProduct,
);
productRouter.get(
  "/",
  protectedRoutes,
  authorizeUser("product:read"),
  getProductList,
);
productRouter.patch(
  "/:id",
  protectedRoutes,
  authorizeUser("product:update"),
  updateProduct,
);
productRouter.delete(
  "/:id",
  protectedRoutes,
  authorizeUser("product:delete"),
  deleteProduct,
);
