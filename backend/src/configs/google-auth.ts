import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import env from "./env";
import { googleAuthService } from "../modules/auth/google/google.service";

passport.use(
  new GoogleStrategy(
    {
      clientID: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      callbackURL: env.GOOGLE_REDIRECT_URI,
      state: true,
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const user = await googleAuthService(profile);

        return done(null, user);
      } catch (error) {
        return done(error);
      }
    },
  ),
);
