import express from "express";
import passport from "passport";
import { googleAuthCallback, googleAuthConfigured } from "./auth.controller";
import { authLimiter } from "../../../configs/rate-limit";

export const oauthRouter = express.Router();

oauthRouter.get(
  "/google",
  authLimiter(),
  googleAuthConfigured,
  passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
  }),
);
oauthRouter.get(
  "/google/callback",
  authLimiter(),
  googleAuthConfigured,
  googleAuthCallback,
);
