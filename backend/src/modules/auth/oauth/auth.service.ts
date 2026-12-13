import type { Profile } from "passport-google-oauth20";
import { User } from "../../user/user.model";
import { AppError } from "../../../utils/error";
import { HTTP_STATUS_CODE } from "../../../utils/http-status-code";

export const googleAuthService = async (profile: Profile) => {
  const email = profile.emails?.find((entry) => entry.verified)?.value
    ?.trim()
    .toLowerCase();

  if (!profile.id || !email || profile._json.email_verified !== true) {
    throw new AppError(
      "Google did not provide a verified email address.",
      HTTP_STATUS_CODE.UNAUTHORIZED,
    );
  }

  const googleUser = await User.findOne({ google_id: profile.id });
  if (googleUser) return googleUser;

  const existingUser = await User.findOne({ email }).select(
    "+google_id +email_verified",
  );
  if (existingUser) {
    if (existingUser.google_id || !existingUser.email_verified) {
      throw new AppError(
        "This email is already associated with another account.",
        HTTP_STATUS_CODE.CONFLICT,
      );
    }

    existingUser.google_id = profile.id;
    await existingUser.save();
    return existingUser;
  }

  return User.create({
    google_id: profile.id,
    email,
    email_verified: true,
    first_name: profile.name?.givenName || "Google",
    last_name: profile.name?.familyName || "User",
    role: "Customer",
    image: profile.photos?.[0]?.value,
  });
};
