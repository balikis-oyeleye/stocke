import express from "express";
import { protectedRoutes } from "../../middlewares/auth";
import { getUserDetails, updateUserDetails } from "./user.controller";

export const userRouter = express.Router();

userRouter.get("/me", protectedRoutes, getUserDetails);
userRouter.patch("/me", protectedRoutes, updateUserDetails);
