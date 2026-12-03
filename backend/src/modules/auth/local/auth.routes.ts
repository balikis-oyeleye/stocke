import express from "express";
import {
  changePassword,
  forgotPassword,
  login,
  logout,
  refreshToken,
  register,
  resendVerificationToken,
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

export const authRouter = express.Router();

authRouter.post("/login", validateRequestSchema(loginSchema), login);
authRouter.post("/register", validateRequestSchema(registerSchema), register);
authRouter.post(
  "/verify-email",
  validateRequestSchema(verifyEmailSchema),
  verifyEmail,
);
authRouter.post(
  "/forgot-password",
  validateRequestSchema(emailSchema),
  forgotPassword,
);
authRouter.post(
  "/reset-password",
  validateRequestSchema(resetPasswordSchema),
  resetPassword,
);
authRouter.post("/refresh-token", refreshToken);
authRouter.post(
  "/change-password",
  protectedRoutes,
  validateRequestSchema(changePasswordSchema),
  changePassword,
);
authRouter.post(
  "/resend-verification-code",
  validateRequestSchema(emailSchema),
  resendVerificationToken,
);
authRouter.post("/logout", protectedRoutes, logout);
