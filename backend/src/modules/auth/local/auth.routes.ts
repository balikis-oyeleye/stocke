import express from "express";
import {
  changePassword,
  forgotPassword,
  login,
  logout,
  refreshToken,
  register,
  resendVerificationCode,
  resetPassword,
  verifyEmail,
} from "./auth.controller";
import { protectedRoutes } from "../../../middlewares/auth";
import { validateRequestSchema } from "../../../middlewares/validate-request-schema";
import {
  changePasswordSchema,
  emailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "./auth.schema";
import { authLimiter } from "../../../configs/rate-limit";

export const authRouter = express.Router();

authRouter.post(
  "/register",
  authLimiter(),
  validateRequestSchema(registerSchema),
  register,
);

authRouter.post(
  "/verify-email",
  authLimiter(10, 5),
  validateRequestSchema(verifyEmailSchema),
  verifyEmail,
);

authRouter.post(
  "/login",
  authLimiter(),
  validateRequestSchema(loginSchema),
  login,
);

authRouter.post(
  "/forgot-password",
  authLimiter(),
  validateRequestSchema(emailSchema),
  forgotPassword,
);

authRouter.post(
  "/reset-password",
  authLimiter(),
  validateRequestSchema(resetPasswordSchema),
  resetPassword,
);

authRouter.post("/refresh-token", authLimiter(5, 30), refreshToken);

authRouter.post(
  "/change-password",
  authLimiter(),
  protectedRoutes,
  validateRequestSchema(changePasswordSchema),
  changePassword,
);

authRouter.post(
  "/resend-verification-code",
  authLimiter(),
  validateRequestSchema(emailSchema),
  resendVerificationCode,
);
authRouter.post("/logout", logout);
