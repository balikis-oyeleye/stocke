import { comparePassword, hashPassword } from "../../../utils/encryption";
import { generateOtp, validateOtp } from "../../../helpers/otp";
import { sendEmail } from "../../../service/email";
import { verificationEmailTemplate } from "../../../templates/verification-email";
import { forgotPasswordEmailTemplate } from "../../../templates/forgot-password";
import { User, type UserDocument } from "../../users/users.model";
import type { z } from "zod";
import type {
  changePasswordSchema,
  emailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "./auth.schema";
import { AppError } from "../../../utils/error";
import { HTTP_STATUS_CODE } from "../../../utils/http-status-code";
import { ensureUserDoesNotExist, findUserByEmail } from "../../../helpers/user";
import {
  createToken,
  generateAuthToken,
  verifyToken,
} from "../../../utils/token";
import env from "../../../configs/env";
import { ACCESS_TOKEN_EXPIRY } from "../../../constants/auth";
import { dateDiff } from "../../../utils/date";
import type { AuthenticatedUser } from "../../../types/express";

const OTP_RESEND_COOLDOWN = 60 * 1000;
const OTP_RETRY_WINDOW = 15 * 60 * 1000;
const MAX_OTP_RETRIES = 5;

export const registerUserService = async (
  payload: z.infer<typeof registerSchema>,
) => {
  await ensureUserDoesNotExist(payload.email);

  const { expiryDate, hashOtp, otp, otp_requested_date } = await generateOtp();

  const data = {
    first_name: payload.first_name,
    last_name: payload.last_name,
    email: payload.email,
    role: payload.role,
  };

  const newUser = new User({
    ...data,
    password_hash: await hashPassword(payload.password),
    verification_otp_hash: hashOtp,
    verification_otp_expiry: expiryDate,
    verification_otp_last_requested: otp_requested_date,
  });

  await newUser.save();

  await sendEmail({
    to: data.email,
    subject: "Verify your Stocke email address",
    html: verificationEmailTemplate(data.first_name, otp),
  });

  return data;
};

export const verifyEmailService = async (
  payload: z.infer<typeof verifyEmailSchema>,
) => {
  const select =
    "+email_verified +verification_otp_hash +verification_otp_expiry +verification_otp_retry_count +verification_otp_retry_window_start +verification_otp_last_requested";

  const user = await findUserByEmail(payload.email, {
    statusCode: HTTP_STATUS_CODE.BAD_REQUEST,
    message: "Invalid or expired verification code",
    select,
  });

  if (user.email_verified) {
    throw new AppError("Email already verified", HTTP_STATUS_CODE.BAD_REQUEST);
  }

  if (
    user.verification_otp_retry_window_start &&
    (dateDiff(user.verification_otp_retry_window_start) || 0) >=
      OTP_RETRY_WINDOW
  ) {
    user.verification_otp_retry_count = 0;
    user.verification_otp_retry_window_start = undefined;
  }

  if (user.verification_otp_retry_count >= MAX_OTP_RETRIES) {
    throw new AppError(
      "Too many verification attempts. Please try again later.",
      HTTP_STATUS_CODE.TOO_MANY_REQUESTS,
    );
  }

  const isValid = await validateOtp(
    payload.otp,
    user.verification_otp_hash,
    user.verification_otp_expiry,
  );

  if (!isValid) {
    user.verification_otp_retry_window_start ??= new Date();
    user.verification_otp_retry_count += 1;
    await user.save();

    throw new AppError(
      "Invalid or expired verification code.",
      HTTP_STATUS_CODE.BAD_REQUEST,
    );
  }

  user.email_verified = true;
  user.verification_otp_hash = undefined;
  user.verification_otp_expiry = undefined;
  user.verification_otp_last_requested = undefined;
  user.verification_otp_retry_count = 0;
  user.verification_otp_retry_window_start = undefined;

  await user.save();
};

export const loginService = async (payload: z.infer<typeof loginSchema>) => {
  const select = "+password_hash +email_verified";

  const user = await findUserByEmail(payload.email, {
    statusCode: HTTP_STATUS_CODE.UNAUTHORIZED,
    message: "Invalid email or password",
    select,
  });
  const isPasswordValid = await comparePassword(
    payload.password,
    user.password_hash,
  );

  if (!isPasswordValid) {
    throw new AppError(
      "Invalid email or password",
      HTTP_STATUS_CODE.UNAUTHORIZED,
    );
  }

  if (!user.email_verified) {
    throw new AppError(
      "Please verify your email address before logging in.",
      HTTP_STATUS_CODE.FORBIDDEN,
    );
  }
  const data = {
    _id: user._id.toString(),
    first_name: user.first_name,
    last_name: user.last_name,
    email: user.email,
    role: user.role,
  };

  const { accessToken, refreshToken } = generateAuthToken(
    data._id,
    data.email,
    data.role,
  );

  return {
    data,
    accessToken,
    refreshToken,
  };
};

export const forgotPasswordService = async (
  payload: z.infer<typeof emailSchema>,
) => {
  const select = "+password_otp_last_requested";

  const user = await User.findOne({ email: payload.email }).select(select);
  if (!user) return;

  const lastRequested = dateDiff(user.password_otp_last_requested);

  if (lastRequested !== undefined && lastRequested < OTP_RESEND_COOLDOWN)
    return;

  const { expiryDate, hashOtp, otp, otp_requested_date } = await generateOtp();

  user.password_otp_hash = hashOtp;
  user.password_otp_expiry = expiryDate;
  user.password_otp_last_requested = otp_requested_date;

  await user.save();

  await sendEmail({
    to: user.email,
    subject: "Reset your Stocke password",
    html: forgotPasswordEmailTemplate(user.first_name, otp),
  });
};

export const resetPasswordService = async (
  payload: z.infer<typeof resetPasswordSchema>,
) => {
  const select =
    "+password_otp_hash +password_otp_expiry +password_otp_retry_count +password_otp_retry_window_start +password_otp_last_requested";

  const user = await findUserByEmail(payload.email, {
    statusCode: HTTP_STATUS_CODE.BAD_REQUEST,
    message: "Invalid or expired verification code.",
    select,
  });

  if (
    user.password_otp_retry_window_start &&
    (dateDiff(user.password_otp_retry_window_start) || 0) >= OTP_RETRY_WINDOW
  ) {
    user.password_otp_retry_count = 0;
    user.password_otp_retry_window_start = undefined;
  }

  if (user.password_otp_retry_count >= MAX_OTP_RETRIES) {
    throw new AppError(
      "Too many verification attempts. Please try again later.",
      HTTP_STATUS_CODE.TOO_MANY_REQUESTS,
    );
  }

  const isValid = await validateOtp(
    payload.otp,
    user.password_otp_hash,
    user.password_otp_expiry,
  );

  if (!isValid) {
    user.password_otp_retry_window_start ??= new Date();
    user.password_otp_retry_count += 1;
    await user.save();

    throw new AppError(
      "Invalid or expired verification code.",
      HTTP_STATUS_CODE.BAD_REQUEST,
    );
  }

  await updatePassword(user, payload.password);
};

export const changePasswordService = async (
  payload: z.infer<typeof changePasswordSchema>,
  userId: AuthenticatedUser["_id"],
) => {
  const select =
    "+password_hash +password_otp_hash +password_otp_expiry +password_otp_last_requested +password_otp_retry_count +password_otp_retry_window_start";

  const userWithPassword = await User.findById(userId).select(select);
  if (!userWithPassword) {
    throw new AppError(
      "Authentication required. Please log in to continue.",
      HTTP_STATUS_CODE.UNAUTHORIZED,
    );
  }

  const isOldPasswordValid = await comparePassword(
    payload.current_password,
    userWithPassword.password_hash,
  );

  if (!isOldPasswordValid) {
    throw new AppError(
      "The current password you entered is incorrect.",
      HTTP_STATUS_CODE.BAD_REQUEST,
    );
  }

  await updatePassword(userWithPassword, payload.new_password);
};

export const refreshTokenService = async (refreshToken: string) => {
  const decoded = verifyToken(refreshToken, env.JWT_REFRESH_TOKEN_SECRET);

  const user = await User.findById(decoded.userId);
  if (!user)
    throw new AppError(
      "Invalid or expired token.",
      HTTP_STATUS_CODE.UNAUTHORIZED,
    );

  const accessToken = createToken(
    user._id.toString(),
    user.email,
    user.role,
    env.JWT_ACCESS_TOKEN_SECRET,
    ACCESS_TOKEN_EXPIRY,
  );

  return accessToken;
};

export const resendVerificationCodeService = async (
  payload: z.infer<typeof emailSchema>,
) => {
  const select = "+email_verified +verification_otp_last_requested";

  const user = await User.findOne({ email: payload.email }).select(select);
  if (!user || user.email_verified) return;

  const lastRequested = dateDiff(user.verification_otp_last_requested);

  if (lastRequested !== undefined && lastRequested < OTP_RESEND_COOLDOWN)
    return;

  const { expiryDate, hashOtp, otp, otp_requested_date } = await generateOtp();

  user.verification_otp_hash = hashOtp;
  user.verification_otp_expiry = expiryDate;
  user.verification_otp_last_requested = otp_requested_date;

  await user.save();

  await sendEmail({
    to: user.email,
    subject: "Resent Verification Code",
    html: verificationEmailTemplate(user.first_name, otp),
  });
};

const updatePassword = async (user: UserDocument, password: string) => {
  const hashedNewPassword = await hashPassword(password);

  user.password_hash = hashedNewPassword;
  user.password_otp_expiry = undefined;
  user.password_otp_hash = undefined;
  user.password_otp_last_requested = undefined;
  user.password_otp_retry_count = 0;
  user.password_otp_retry_window_start = undefined;

  await user.save();
};
