import request from "supertest";
import passport from "passport";
import type { Profile } from "passport-google-oauth20";
import { app } from "../../../app";
import env from "../../../configs/env";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../../constants/auth";
import { User } from "../../user/user.model";
import { googleAuthService } from "./auth.service";
import { verifyToken } from "../../../utils/token";
import { HTTP_STATUS_CODE } from "../../../utils/http-status-code";

vi.mock("../../../configs/env", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../configs/env")>();
  return {
    default: {
      ...original.default,
      FRONTEND_URL: "http://localhost:3000",
      GOOGLE_CLIENT_ID: "test-google-client",
      GOOGLE_CLIENT_SECRET: "test-google-secret",
      GOOGLE_REDIRECT_URI: "http://localhost:5000/api/v1/auth/google/callback",
    },
  };
});

const googleProfile = {
  provider: "google",
  id: "google-user-123",
  displayName: "Jane Doe",
  name: { givenName: "Jane", familyName: "Doe" },
  emails: [{ value: "Jane@Example.com", verified: true }],
  photos: [{ value: "https://example.com/jane.png" }],
  _json: { email_verified: true },
} as Profile;

const cookie = (headers: string | string[] | undefined, name: string) =>
  (Array.isArray(headers) ? headers : headers ? [headers] : [])
    .find((header) => header.startsWith(`${name}=`));

type GoogleStrategyForTest = {
  _oauth2: {
    getOAuthAccessToken: (
      code: string,
      params: unknown,
      callback: (
        error: Error | null,
        accessToken: string,
        refreshToken: string,
        params: object,
      ) => void,
    ) => void;
  };
  userProfile: (
    accessToken: string,
    done: (error: Error | null, profile?: Profile) => void,
  ) => void;
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Google OAuth", () => {
  it("starts Google sign-in with a state cookie and the required scopes", async () => {
    const res = await request(app)
      .get("/api/v1/auth/google")
      .expect(HTTP_STATUS_CODE.FOUND);
    const redirect = new URL(res.headers.location);
    const stateCookie = cookie(res.headers["set-cookie"], "stock-google-oauth-state");

    expect(redirect.hostname).toBe("accounts.google.com");
    expect(redirect.searchParams.get("scope")?.split(" ")).toEqual([
      "profile",
      "email",
    ]);
    expect(redirect.searchParams.get("state")).toMatch(/^[0-9a-f]{64}$/);
    expect(stateCookie).toContain(`stock-google-oauth-state=${redirect.searchParams.get("state")}`);
    expect(stateCookie).toMatch(/; HttpOnly(?:;|$)/i);
    expect(stateCookie).toMatch(/; Path=\/api\/v1\/auth\/google(?:;|$)/i);
  });

  it("rejects malformed state and clears the state cookie", async () => {
    const start = await request(app).get("/api/v1/auth/google");
    const stateCookie = cookie(start.headers["set-cookie"], "stock-google-oauth-state")
      ?.split(";")[0];

    const res = await request(app)
      .get("/api/v1/auth/google/callback")
      .query({ code: "unused", state: "é".repeat(64) })
      .set("Cookie", stateCookie!)
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);

    expect(res.body.message).toBe("Google authentication failed.");
    const cleared = cookie(res.headers["set-cookie"], "stock-google-oauth-state");
    expect(cleared).not.toMatch(/; Max-Age=/i);
    expect(cleared).toMatch(/; Path=\/api\/v1\/auth\/google(?:;|$)/i);
  });

  it("creates a Google user and signs them in through the callback", async () => {
    const strategy = (
      passport as typeof passport & {
        _strategy: (name: string) => GoogleStrategyForTest;
      }
    )._strategy("google");
    vi.spyOn(strategy._oauth2, "getOAuthAccessToken").mockImplementation(
      (_code, _params, done) => done(null, "google-access", "", {}),
    );
    vi.spyOn(strategy, "userProfile").mockImplementation((_token, done) =>
      done(null, googleProfile),
    );

    const start = await request(app).get("/api/v1/auth/google");
    const state = new URL(start.headers.location).searchParams.get("state");
    const stateCookie = cookie(start.headers["set-cookie"], "stock-google-oauth-state")
      ?.split(";")[0];

    const res = await request(app)
      .get("/api/v1/auth/google/callback")
      .query({ code: "google-code", state })
      .set("Cookie", stateCookie!)
      .expect(HTTP_STATUS_CODE.FOUND);

    const user = await User.findOne({ email: "jane@example.com" }).select(
      "+google_id +email_verified",
    );
    expect(user).toMatchObject({
      first_name: "Jane",
      last_name: "Doe",
      role: "Customer",
      google_id: googleProfile.id,
      email_verified: true,
    });
    expect(res.headers.location).toBe(env.FRONTEND_URL);
    const accessToken = cookie(res.headers["set-cookie"], ACCESS_TOKEN)
      ?.split(";")[0]
      .split("=")[1];
    expect(verifyToken(accessToken!, env.JWT_ACCESS_TOKEN_SECRET).userId).toBe(
      user?.id,
    );
    expect(cookie(res.headers["set-cookie"], REFRESH_TOKEN)).toBeTruthy();
  });

  it("rejects an email owned by a local account without linking it", async () => {
    const localUser = await User.create({
      first_name: "Jane",
      last_name: "Local",
      email: "jane@example.com",
      email_verified: true,
    });

    await expect(googleAuthService(googleProfile)).rejects.toMatchObject({
      statusCode: HTTP_STATUS_CODE.CONFLICT,
    });
    expect((await User.findById(localUser.id).select("+google_id"))?.google_id).toBeUndefined();
  });

  it("rejects a Google profile without a verified email", async () => {
    await expect(
      googleAuthService({
        ...googleProfile,
        emails: [{ value: "jane@example.com", verified: false }],
      }),
    ).rejects.toMatchObject({ statusCode: HTTP_STATUS_CODE.UNAUTHORIZED });
    expect(await User.countDocuments()).toBe(0);
  });
});
