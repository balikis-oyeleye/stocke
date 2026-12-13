import express from "express";
import { googleAuthController } from "./auth.controller";

export const oauthRouter = express.Router();

oauthRouter.post("/google", googleAuthController);
