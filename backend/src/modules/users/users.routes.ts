import express from "express";
import { protectedRoutes } from "../../middlewares/auth";
import { getUserDetails, updateUserDetails } from "./users.controller";
import { updateUserSchema } from "./users.schema";
import { validateRequestSchema } from "../../middlewares/validate-request-schema";
import { upload } from "../../middlewares/multer";

export const userRouter = express.Router();

userRouter.get("/me", protectedRoutes, getUserDetails);
userRouter.patch(
  "/me",
  protectedRoutes,
  upload.single("image"),
  validateRequestSchema(updateUserSchema),
  updateUserDetails,
);
