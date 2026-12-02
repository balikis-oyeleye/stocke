import env from "../configs/env.js";
import { ACCESS_TOKEN } from "../constants/auth.js";
import { responseHandler } from "../helpers/response-handler.js";
import { HTTP_STATUS_CODE } from "../utils/http-status-code.js";
import { verifyToken } from "../utils/token.js";
import type { Request, Response, NextFunction } from "express";

export const protectedRoutes = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const accessToken = req.cookies[ACCESS_TOKEN];

  try {
    const decoded = verifyToken(accessToken, env.JWT_ACCESS_TOKEN_SECRET);

    // Make authenticated user information available
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };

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
