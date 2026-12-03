import env from "../configs/env";
import { ACCESS_TOKEN_EXPIRY, REFRESH_TOKEN_EXPIRY } from "../constants/auth";
import { type ROLE } from "../types/user";
import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import { AppError } from "./error";
import { HTTP_STATUS_CODE } from "./http-status-code";

export interface TokenPayload extends JwtPayload {
  userId: string;
  email: string;
  role: "Seller" | "Customer";
}

export const createToken = (
  userId: string,
  email: string,
  role: TokenPayload["role"],
  secret: string,
  expiration: number,
): string => {
  const payload = { userId, email, role };

  return jwt.sign(payload, secret, {
    expiresIn: expiration as SignOptions["expiresIn"],
  });
};

export const verifyToken = (token: string, secret: string): TokenPayload => {
  try {
    const decoded = jwt.verify(token, secret);

    if (
      typeof decoded === "string" ||
      typeof decoded.userId !== "string" ||
      typeof decoded.email !== "string" ||
      !["Seller", "Customer"].includes(decoded.role)
    ) {
      throw new AppError(
        "Invalid or expired token.",
        HTTP_STATUS_CODE.UNAUTHORIZED,
      );
    }

    return decoded as TokenPayload;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AppError(
        "Invalid or expired token.",
        HTTP_STATUS_CODE.UNAUTHORIZED,
      );
    }

    throw error;
  }
};

export const generateAuthToken = (id: string, email: string, role: ROLE) => {
  const refreshToken = createToken(
    id,
    email,
    role,
    env.JWT_REFRESH_TOKEN_SECRET,
    REFRESH_TOKEN_EXPIRY,
  );

  const accessToken = createToken(
    id,
    email,
    role,
    env.JWT_ACCESS_TOKEN_SECRET,
    ACCESS_TOKEN_EXPIRY,
  );

  return { accessToken, refreshToken };
};
