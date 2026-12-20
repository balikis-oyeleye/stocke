import { Express } from "express";
import { authRouter } from "./auth/local/auth.routes";
import { oauthRouter } from "./auth/oauth/auth.routes";
import { userRouter } from "./users/users.routes";

export const setupRoutes = (app: Express) => {
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/auth", oauthRouter);
  app.use("/api/v1/users", userRouter);
};
