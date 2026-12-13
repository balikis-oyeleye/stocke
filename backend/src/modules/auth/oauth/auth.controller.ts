import passport from "passport";
import type { Request, Response, NextFunction } from "express";
import env from "../../../configs/env";
import { attachTokensToCookies } from "../../../helpers/cookie";
import { responseHandler } from "../../../helpers/response-handler";
import { generateAuthToken } from "../../../utils/token";
import { HTTP_STATUS_CODE } from "../../../utils/http-status-code";
import type { UserDocument } from "../../user/user.model";

export const googleAuthConfigured = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (
    !env.GOOGLE_CLIENT_ID ||
    !env.GOOGLE_CLIENT_SECRET ||
    !env.GOOGLE_REDIRECT_URI ||
    !env.FRONTEND_URL
  ) {
    return responseHandler(
      res,
      false,
      HTTP_STATUS_CODE.SERVICE_UNAVAILABLE,
      "Google sign-in is not configured.",
    );
  }
  next();
};

export const googleAuthCallback = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  passport.authenticate(
    "google",
    { session: false },
    (error: unknown, user?: UserDocument | false) => {
      if (error) return next(error);
      if (!user) {
        return responseHandler(
          res,
          false,
          HTTP_STATUS_CODE.UNAUTHORIZED,
          "Google authentication failed.",
        );
      }

      const { accessToken, refreshToken } = generateAuthToken(
        user._id.toString(),
        user.email,
        user.role,
      );
      attachTokensToCookies(res, accessToken, refreshToken);
      return res.redirect(env.FRONTEND_URL);
    },
  )(req, res, next);
};
