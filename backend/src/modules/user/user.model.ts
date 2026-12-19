import mongoose, { InferSchemaType, HydratedDocument } from "mongoose";

const userSchema = new mongoose.Schema(
  {
    first_name: {
      type: String,
      required: true,
      trim: true,
    },
    last_name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      lowercase: true,
    },
    role: {
      type: String,
      enum: ["Seller", "Customer"],
      default: "Customer",
    },
    image: {
      type: String,
      trim: true,
    },
    image_public_id: {
      type: String,
      select: false,
    },
    email_verified: {
      type: Boolean,
      default: false,
      select: false,
    },
    password_hash: {
      type: String,
      select: false,
    },
    verification_otp_hash: {
      type: String,
      trim: true,
      select: false,
    },
    verification_otp_expiry: {
      type: Date,
      select: false,
    },
    verification_otp_last_requested: {
      type: Date,
      select: false,
    },
    verification_otp_retry_count: {
      type: Number,
      default: 0,
      select: false,
    },
    verification_otp_retry_window_start: {
      type: Date,
      select: false,
    },
    password_otp_hash: {
      type: String,
      trim: true,
      select: false,
    },
    password_otp_expiry: {
      type: Date,
      select: false,
    },
    password_otp_last_requested: {
      type: Date,
      select: false,
    },
    password_otp_retry_count: {
      type: Number,
      default: 0,
      select: false,
    },
    password_otp_retry_window_start: {
      type: Date,
      select: false,
    },
    google_id: {
      type: String,
      trim: true,
      select: false,
      unique: true,
      sparse: true,
    },
  },
  {
    timestamps: true,
  },
);

export const User = mongoose.model("User", userSchema);

export type IUser = InferSchemaType<typeof userSchema>;

export type UserDocument = HydratedDocument<IUser>;
