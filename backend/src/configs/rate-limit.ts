import rateLimit from "express-rate-limit";
import slowDown from "express-slow-down";

const FIVE_MINUTES = 5 * 60 * 1000;
const ONE_MINUTES = 60 * 1000;

export const limiter = rateLimit({
  windowMs: FIVE_MINUTES,
  max: 5,
});

export const speedLimiter = slowDown({
  windowMs: FIVE_MINUTES,
  delayAfter: 10,
  delayMs: () => 2000,
});

export const authLimiter = rateLimit({
  windowMs: ONE_MINUTES,
  max: 5,
});
