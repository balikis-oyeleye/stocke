import slowDown from "express-slow-down";
import rateLimit, { type Options } from "express-rate-limit";
import { responseHandler } from "../helpers/response-handler";
import { HTTP_STATUS_CODE } from "../utils/http-status-code";

const rateLimitOptions: Partial<Options> = {
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    return responseHandler(
      res,
      false,
      HTTP_STATUS_CODE.TOO_MANY_REQUESTS,
      "Too many requests. Please try again later.",
    );
  },
};

const ONE_MINUTE = 60 * 1000;

export const limiter = rateLimit({
  ...rateLimitOptions,
  windowMs: ONE_MINUTE * 15,
  max: 200,
});

export const authLimiter = (
  windowInMinutes?: number,
  maxNumberOfRequest?: number,
) =>
  rateLimit({
    ...rateLimitOptions,
    windowMs: ONE_MINUTE * (windowInMinutes ?? 15),
    max: maxNumberOfRequest ?? 5,
  });

export const speedLimiter = slowDown({
  windowMs: ONE_MINUTE * 15,
  delayAfter: 100,
  delayMs: () => 2000,
});
