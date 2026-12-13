import { randomBytes, timingSafeEqual } from "node:crypto";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import type { Request } from "express";
import env from "./env";
import { googleAuthService } from "../modules/auth/oauth/auth.service";
import { COOKIE_OPTIONS } from "../helpers/cookie";

const STATE_COOKIE = "stock-google-oauth-state";
const STATE_COOKIE_OPTIONS = {
  ...COOKIE_OPTIONS,
  path: "/api/v1/auth/google",
  maxAge: 10 * 60 * 1000,
};

type StoreCallback = (error: Error | null, state: string) => void;
type VerifyCallback = (
  error: Error | null,
  valid: boolean,
  state?: unknown,
) => void;

const stateStore = {
  store(req: Request, metaOrDone: unknown, callback?: StoreCallback) {
    const done = callback ?? (metaOrDone as StoreCallback);
    const state = randomBytes(32).toString("hex");
    req.res?.cookie(STATE_COOKIE, state, STATE_COOKIE_OPTIONS);
    done(null, state);
  },
  verify(
    req: Request,
    state: string,
    metaOrDone: unknown,
    callback?: VerifyCallback,
  ) {
    const done = callback ?? (metaOrDone as VerifyCallback);
    const { [STATE_COOKIE]: storedState } = req.cookies;
    req.res?.clearCookie(STATE_COOKIE, STATE_COOKIE_OPTIONS);
    const valid =
      typeof state === "string" &&
      typeof storedState === "string" &&
      state.length === storedState.length &&
      timingSafeEqual(Buffer.from(state), Buffer.from(storedState));
    done(null, valid, undefined);
  },
};

if (
  env.GOOGLE_CLIENT_ID &&
  env.GOOGLE_CLIENT_SECRET &&
  env.GOOGLE_REDIRECT_URI
) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        callbackURL: env.GOOGLE_REDIRECT_URI,
        state: true,
        store: stateStore,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const user = await googleAuthService(profile);
          done(null, user);
        } catch (error) {
          done(error);
        }
      },
    ),
  );
}
