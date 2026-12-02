import env from "../configs/env.js";
import { ACCESS_TOKEN } from "../constants/auth.js";
import { responseHandler } from "../helpers/response-handler.js";
import { User } from "../modules/user/user.model.js";
import { HTTP_STATUS_CODE } from "../utils/http-status-code.js";
import { verifyToken } from "../utils/token.js";
import type { Request, Response, NextFunction } from "express";

export const protectedRoutes = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const accessToken = req.cookies[ACCESS_TOKEN];
  if (!accessToken || typeof accessToken !== "string")
    return responseHandler(
      res,
      false,
      HTTP_STATUS_CODE.UNAUTHORIZED,
      "Authentication required. Please log in to continue.",
    );

  try {
    const decoded = verifyToken(accessToken, env.JWT_ACCESS_TOKEN_SECRET);

    const user = await User.findById(decoded.userId);

    if (!user)
      return responseHandler(
        res,
        false,
        HTTP_STATUS_CODE.UNAUTHORIZED,
        "Authentication required. Please log in to continue.",
      );

    // Make authenticated user information available
    req.user = user;

    next();
  } catch {
    return responseHandler(
      res,
      false,
      HTTP_STATUS_CODE.UNAUTHORIZED,
      "Invalid or expired authorization token",
    );
  }
};
