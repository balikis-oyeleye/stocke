import { Request, type Response } from "express";
import {
  changePasswordSchema,
  emailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "./auth.schema";
import { HTTP_STATUS_CODE } from "../../../utils/http-status-code";
import { responseHandler } from "../../../helpers/response-handler";
import type { ValidatedRequest } from "../../../types/request";
import {
  changePasswordService,
  forgotPasswordService,
  loginService,
  refreshTokenService,
  registerUserService,
  resendVerificationCodeService,
  resetPasswordService,
  verifyEmailService,
} from "./auth.service";
import {
  attachAccessTokenToCookie,
  attachTokensToCookies,
  clearTokensFromCookies,
} from "../../../helpers/cookie";
import { REFRESH_TOKEN } from "../../../constants/auth";

export const register = async (
  req: ValidatedRequest<typeof registerSchema>,
  res: Response,
) => {
  const data = await registerUserService(req.body);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.CREATED,
    "User created successfully",
    { data },
  );
};

export const verifyEmail = async (
  req: ValidatedRequest<typeof verifyEmailSchema>,
  res: Response,
) => {
  await verifyEmailService(req.body);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Email verified successfully",
  );
};

export const login = async (
  req: ValidatedRequest<typeof loginSchema>,
  res: Response,
) => {
  const { data, accessToken, refreshToken } = await loginService(req.body);

  attachTokensToCookies(res, accessToken, refreshToken);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "User logged in successfully",
    { data },
  );
};

export const forgotPassword = async (
  req: ValidatedRequest<typeof emailSchema>,
  res: Response,
) => {
  await forgotPasswordService(req.body);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "If you have an account with us, check your email for instructions to reset your password",
  );
};

export const resetPassword = async (
  req: ValidatedRequest<typeof resetPasswordSchema>,
  res: Response,
) => {
  await resetPasswordService(req.body);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Password reset successfully",
  );
};

export const changePassword = async (
  req: ValidatedRequest<typeof changePasswordSchema>,
  res: Response,
) => {
  if (!req.user) {
    return responseHandler(
      res,
      false,
      HTTP_STATUS_CODE.UNAUTHORIZED,
      "Authentication required. Please log in to continue.",
    );
  }

  await changePasswordService(req.body, req.user._id);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Password changed successfully",
  );
};

export const logout = (_req: Request, res: Response) => {
  clearTokensFromCookies(res);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Logged out successfully",
  );
};

export const refreshToken = async (req: Request, res: Response) => {
  const { [REFRESH_TOKEN]: refreshToken } = req.cookies;

  if (!refreshToken || typeof refreshToken !== "string")
    return responseHandler(
      res,
      false,
      HTTP_STATUS_CODE.UNAUTHORIZED,
      "Invalid token.",
    );

  const accessToken = await refreshTokenService(refreshToken);

  attachAccessTokenToCookie(res, accessToken);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "Access Token updated successfully",
  );
};

export const resendVerificationCode = async (
  req: ValidatedRequest<typeof emailSchema>,
  res: Response,
) => {
  await resendVerificationCodeService(req.body);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "If your account requires verification, a verification code will be sent to your email.",
  );
};
