import env from "../configs/env.js";
import { ACCESS_TOKEN } from "../constants/auth.js";
import { responseHandler } from "../helpers/response-handler.js";
import { User } from "../modules/users/users.model.js";
import { HTTP_STATUS_CODE } from "../utils/http-status-code.js";
import { verifyToken } from "../utils/token.js";
import type { Request, Response, NextFunction } from "express";

const authenticationRequired = (res: Response) =>
  responseHandler(
    res,
    false,
    HTTP_STATUS_CODE.UNAUTHORIZED,
    "Authentication required. Please log in to continue.",
  );

export const protectedRoutes = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { [ACCESS_TOKEN]: accessToken } = req.cookies;
  if (!accessToken || typeof accessToken !== "string")
    return authenticationRequired(res);

  const decoded = verifyToken(accessToken, env.JWT_ACCESS_TOKEN_SECRET);

  // returns plain js object. That's why we need to use lean() method to get plain js object instead of mongoose document
  const user = await User.findById(decoded.userId)
    .select("_id first_name last_name email role image")
    .lean();

  if (!user) return authenticationRequired(res);

  // Make authenticated user information available
  req.user = user;

  next();
};
