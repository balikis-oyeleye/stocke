import express from "express";
import { protectedRoutes } from "../../middlewares/auth";
import { getUserDetails, updateUserDetails } from "./user.controller";
import { updateUserSchema } from "./user.schema";
import { validateRequestSchema } from "../../middlewares/validate-request-schema";

export const userRouter = express.Router();

userRouter.get("/me", protectedRoutes, getUserDetails);
userRouter.patch(
  "/me",
  protectedRoutes,
  validateRequestSchema(updateUserSchema),
  updateUserDetails,
);
