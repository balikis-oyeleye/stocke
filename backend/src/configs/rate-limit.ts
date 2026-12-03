import rateLimit from "express-rate-limit";
import slowDown from "express-slow-down";

const ONE_MINUTE = 60 * 1000;

export const limiter = rateLimit({
  windowMs: ONE_MINUTE * 15,
  max: 200,
});

export const speedLimiter = slowDown({
  windowMs: ONE_MINUTE * 15,
  delayAfter: 100,
  delayMs: () => 2000,
});

export const authLimiter = (window?: number, max?: number) =>
  rateLimit({
    windowMs: ONE_MINUTE * (window ?? 15),
    max: max ?? 5,
  });
