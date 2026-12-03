import rateLimit from "express-rate-limit";
import slowDown from "express-slow-down";

const FIVE_MINUTES = 15 * 60 * 1000;
const ONE_MINUTE = 60 * 1000;

export const limiter = rateLimit({
  windowMs: FIVE_MINUTES,
  max: 200,
});

export const speedLimiter = slowDown({
  windowMs: FIVE_MINUTES,
  delayAfter: 100,
  delayMs: () => 2000,
});

export const authLimiter = rateLimit({
  windowMs: ONE_MINUTE,
  max: 5,
});
