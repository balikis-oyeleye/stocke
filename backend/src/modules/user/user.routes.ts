import express from "express";
import { protectedRoutes } from "../../middlewares/auth";
import { getUserDetails } from "./user.controller";

export const userRouter = express.Router();

userRouter.get("/me", protectedRoutes, getUserDetails);
