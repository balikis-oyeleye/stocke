import { z } from "zod";

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
    message: "Password must not exceed 72 bytes",
  });

const otpSchema = z.string().regex(/^\d{6}$/, "OTP must be 6 numeric digits");

export const registerSchema = z.object({
  first_name: z
    .string()
    .trim()
    .min(2, "First name must be at least 2 characters")
    .max(50, "First name must not exceed 50 characters"),

  last_name: z
    .string()
    .trim()
    .min(2, "Last name must be at least 2 characters")
    .max(50, "Last name must not exceed 50 characters"),

  email: z.email("Please enter a valid email address").trim().toLowerCase(),

  password: passwordSchema,

  role: z.enum(["Seller", "Customer"]).default("Customer"),
});

export const verifyEmailSchema = z.object({
  otp: otpSchema,
  email: z.email("Please enter a valid email address").trim().toLowerCase(),
});

export const loginSchema = z.object({
  email: z.email("Please enter a valid email address").trim().toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const emailSchema = z.object({
  email: z.email("Please enter a valid email address").trim().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  otp: otpSchema,
  password: passwordSchema,
  email: z.email("Please enter a valid email address").trim().toLowerCase(),
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(8, "Password must be at least 8 characters"),
  new_password: passwordSchema,
});
