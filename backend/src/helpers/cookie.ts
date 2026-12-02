import env from "../configs/env";
import { type CookieOptions, type Response } from "express";
import {
  ACCESS_TOKEN,
  ACCESS_TOKEN_EXPIRY,
  REFRESH_TOKEN,
  REFRESH_TOKEN_EXPIRY,
} from "../constants/auth";

export const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

export const attachTokensToCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string,
) => {
  res.cookie(ACCESS_TOKEN, accessToken, {
    ...COOKIE_OPTIONS,
    maxAge: ACCESS_TOKEN_EXPIRY * 1000,
  });

  res.cookie(REFRESH_TOKEN, refreshToken, {
    ...COOKIE_OPTIONS,
    maxAge: REFRESH_TOKEN_EXPIRY * 1000,
  });
};

export const clearTokensFromCookies = (res: Response) => {
  res.clearCookie(ACCESS_TOKEN, COOKIE_OPTIONS);

  res.clearCookie(REFRESH_TOKEN, COOKIE_OPTIONS);
};

export const attachAccessTokenToCookie = (
  res: Response,
  accessToken: string,
) => {
  res.cookie(ACCESS_TOKEN, accessToken, {
    ...COOKIE_OPTIONS,
    maxAge: ACCESS_TOKEN_EXPIRY * 1000,
  });
};
