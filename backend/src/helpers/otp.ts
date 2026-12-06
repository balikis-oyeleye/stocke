import crypto from "node:crypto";
import { comparePassword, hashPassword } from "../utils/encryption";
import { hasExpired } from "../utils/date";

export const generateVerificationOTP = (): string => {
  return crypto.randomInt(100000, 1000000).toString();
};

export const generateOtp = async (timeInMinutes: number = 10) => {
  const otp = generateVerificationOTP();
  const hashOtp = await hashPassword(otp);
  const expiryDate = new Date(Date.now() + timeInMinutes * 60 * 1000);
  const otp_requested_date = new Date(Date.now() + 60 * 1000);

  return { otp, hashOtp, expiryDate, otp_requested_date };
};

export const validateOtp = async (
  otp: string,
  verification_otp_hash?: string | null,
  verification_otp_expiry?: NativeDate | null,
) => {
  if (
    !verification_otp_expiry ||
    !verification_otp_hash ||
    hasExpired(verification_otp_expiry)
  )
    return false;

  const isOTPMatch = await comparePassword(otp, verification_otp_hash);

  return isOTPMatch;
};
