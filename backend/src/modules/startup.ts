import { Express } from "express";
import { authRouter } from "./auth/local/auth.routes";
import { oauthRouter } from "./auth/oauth/auth.routes";
import { userRouter } from "./users/users.routes";
import { categoriesRouter } from "./categories/categories.route";
import { productRouter } from "./products/products.route";

export const setupRoutes = (app: Express) => {
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/auth", oauthRouter);
  app.use("/api/v1/users", userRouter);
  app.use("/api/v1/categories", categoriesRouter);
  app.use("/api/v1/products", productRouter);
};
