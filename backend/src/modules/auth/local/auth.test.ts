import request from "supertest";
import { app } from "../../../app";
import { HTTP_STATUS_CODE } from "../../../utils/http-status-code";
import { User, type IUser } from "../../users/users.model";
import { sendEmail } from "../../../service/email";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../../constants/auth";
import { comparePassword, hashPassword } from "../../../utils/encryption";
import { createToken } from "../../../utils/token";
import env from "../../../configs/env";
import { cookie, cookieHeader } from "../../../helpers/test";

const payload = {
  first_name: "Jane",
  last_name: "Doe",
  email: "test@mail.com",
  role: "Seller" as const,
};

const payloadWithPassword = {
  ...payload,
  password: "Password123@",
};

const createUser = async (overrides: Partial<IUser> = {}) =>
  User.create({
    ...payload,
    password_hash: await hashPassword(payloadWithPassword.password),
    ...overrides,
  });

describe("POST /register", () => {
  it("registers a user, sends verification mail, and rejects a duplicate", async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send(payloadWithPassword)
      .expect(HTTP_STATUS_CODE.CREATED);

    expect(res.body.data).toMatchObject(payload);
    expect(res.body.data).not.toHaveProperty("password");
    expect(res.body.data).not.toHaveProperty("password_hash");
    expect(res.body.data).not.toHaveProperty("verification_otp_hash");

    const user = await User.findOne({ email: payload.email }).select(
      "+password_hash +email_verified",
    );

    expect(user).not.toBeNull();
    expect(user).toMatchObject(payload);
    expect(user?.password_hash).not.toBe(payloadWithPassword.password);
    expect(
      await comparePassword(payloadWithPassword.password, user!.password_hash),
    ).toBe(true);
    expect(user?.email_verified).toBe(false);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: payload.email }),
    );

    const res2 = await request(app)
      .post("/api/v1/auth/register")
      .send(payloadWithPassword)
      .expect(HTTP_STATUS_CODE.CONFLICT);

    expect(res2.body.success).toBe(false);
    expect(res2.body.message).toBe("User already exists");
  });

  it("should send the appropriate validation message", async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({})
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.success).toBe(false);

    expect(res.body.message).toBe(
      "Validation failed. Please check your input and try again.",
    );

    expect(res.body.errors.fieldErrors).toMatchObject({
      first_name: expect.arrayContaining([expect.any(String)]),
      last_name: expect.arrayContaining([expect.any(String)]),
      email: expect.arrayContaining([expect.any(String)]),
      password: expect.arrayContaining([expect.any(String)]),
    });
  });
});

describe("POST /verify-email", () => {
  it("verifies a valid code and clears the verification state", async () => {
    await createUser({
      verification_otp_hash: await hashPassword("123456"),
      verification_otp_expiry: new Date(Date.now() + 60_000),
    });

    const res = await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ email: payload.email, otp: "123456" })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.message).toBe("Email verified successfully");
    const user = await User.findOne({ email: payload.email }).select(
      "+email_verified +verification_otp_hash +verification_otp_expiry",
    );
    expect(user?.email_verified).toBe(true);
    expect(user?.verification_otp_hash).toBeUndefined();
    expect(user?.verification_otp_expiry).toBeUndefined();
  });

  it("rejects an invalid code and tracks attempts", async () => {
    await createUser({
      verification_otp_hash: await hashPassword("123456"),
      verification_otp_expiry: new Date(Date.now() + 60_000),
    });

    const res = await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ email: payload.email, otp: "654321" })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe("Invalid or expired verification code.");
    const user = await User.findOne({ email: payload.email }).select(
      "+verification_otp_retry_count +email_verified",
    );
    expect(user?.verification_otp_retry_count).toBe(1);
    expect(user?.email_verified).toBe(false);
  });

  it("rejects an expired code", async () => {
    await createUser({
      verification_otp_hash: await hashPassword("123456"),
      verification_otp_expiry: new Date(Date.now() - 60_000),
    });

    const res = await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ email: payload.email, otp: "123456" })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe("Invalid or expired verification code.");
  });

  it("blocks verification after five failed attempts", async () => {
    await createUser({
      verification_otp_retry_count: 5,
      verification_otp_retry_window_start: new Date(),
    });

    const res = await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ email: payload.email, otp: "123456" })
      .expect(HTTP_STATUS_CODE.TOO_MANY_REQUESTS);

    expect(res.body.message).toBe(
      "Too many verification attempts. Please try again later.",
    );
  });

  it("allows verification after the retry window expires", async () => {
    await createUser({
      verification_otp_hash: await hashPassword("123456"),
      verification_otp_expiry: new Date(Date.now() + 60_000),
      verification_otp_retry_count: 5,
      verification_otp_retry_window_start: new Date(Date.now() - 16 * 60_000),
    });

    await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ email: payload.email, otp: "123456" })
      .expect(HTTP_STATUS_CODE.OK);

    const user = await User.findOne({ email: payload.email }).select(
      "+email_verified +verification_otp_retry_count +verification_otp_retry_window_start",
    );
    expect(user?.email_verified).toBe(true);
    expect(user?.verification_otp_retry_count).toBe(0);
    expect(user?.verification_otp_retry_window_start).toBeUndefined();
  });

  it("rejects an already verified email", async () => {
    await createUser({ email_verified: true });

    const res = await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ email: payload.email, otp: "123456" })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe("Email already verified");
  });
});

describe("POST /login", () => {
  it("logs in a verified user and sets both authentication cookies", async () => {
    const user = await createUser({ email_verified: true });

    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: payloadWithPassword.password })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toMatchObject({ ...payload, _id: user.id });
    expect(res.body.data).not.toHaveProperty("password_hash");
    expect(cookie(res.headers["set-cookie"], ACCESS_TOKEN)).toBeTruthy();
    expect(cookie(res.headers["set-cookie"], REFRESH_TOKEN)).toBeTruthy();
    for (const name of [ACCESS_TOKEN, REFRESH_TOKEN]) {
      const header = cookieHeader(res.headers["set-cookie"], name);
      expect(header).toMatch(/; HttpOnly(?:;|$)/i);
      expect(header).toMatch(/; SameSite=Lax(?:;|$)/i);
      expect(header).toMatch(/; Path=\/(?:;|$)/i);
    }
  });

  it("rejects an unknown email or wrong password", async () => {
    await createUser({ email_verified: true });

    for (const credentials of [
      { email: "unknown@mail.com", password: payloadWithPassword.password },
      { email: payload.email, password: "WrongPassword123" },
    ]) {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send(credentials)
        .expect(HTTP_STATUS_CODE.UNAUTHORIZED);
      expect(res.body.message).toBe("Invalid email or password");
    }
  });

  it("requires email verification", async () => {
    await createUser();

    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: payloadWithPassword.password })
      .expect(HTTP_STATUS_CODE.FORBIDDEN);

    expect(res.body.message).toBe(
      "Please verify your email address before logging in.",
    );
  });
});

describe("POST /forgot-password", () => {
  it("sends a reset email and stores a code for an existing user", async () => {
    await createUser();

    const res = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: payload.email })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.success).toBe(true);
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: payload.email,
        subject: "Reset your Stocke password",
      }),
    );
    const user = await User.findOne({ email: payload.email }).select(
      "+password_otp_hash +password_otp_expiry",
    );
    expect(user?.password_otp_hash).toBeTruthy();
    expect(user?.password_otp_expiry).toBeInstanceOf(Date);
  });

  it("returns the same response for an unknown email without sending mail", async () => {
    const res = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "unknown@mail.com" })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.message).toContain("If you have an account with us");
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("does not resend during the cooldown", async () => {
    await createUser({ password_otp_last_requested: new Date() });

    await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: payload.email })
      .expect(HTTP_STATUS_CODE.OK);

    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("POST /reset-password", () => {
  it("updates the password and clears the reset code", async () => {
    await createUser({
      email_verified: true,
      password_otp_hash: await hashPassword("123456"),
      password_otp_expiry: new Date(Date.now() + 60_000),
    });

    const res = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({
        email: payload.email,
        otp: "123456",
        password: "NewPassword123@",
      })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.message).toBe("Password reset successfully");
    const user = await User.findOne({ email: payload.email }).select(
      "+password_otp_hash +password_hash",
    );
    expect(user?.password_otp_hash).toBeUndefined();
    expect(await comparePassword("NewPassword123@", user!.password_hash)).toBe(
      true,
    );
    expect(
      await comparePassword(payloadWithPassword.password, user!.password_hash),
    ).toBe(false);
    await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: "NewPassword123@" })
      .expect(HTTP_STATUS_CODE.OK);
  });

  it("rejects an invalid code and records the attempt", async () => {
    await createUser({
      password_otp_hash: await hashPassword("123456"),
      password_otp_expiry: new Date(Date.now() + 60_000),
    });

    const res = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({
        email: payload.email,
        otp: "654321",
        password: "NewPassword123@",
      })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe("Invalid or expired verification code.");
    const user = await User.findOne({ email: payload.email }).select(
      "+password_otp_retry_count",
    );
    expect(user?.password_otp_retry_count).toBe(1);
  });

  it("blocks reset after five failed attempts", async () => {
    await createUser({
      password_otp_retry_count: 5,
      password_otp_retry_window_start: new Date(),
    });

    const res = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({
        email: payload.email,
        otp: "123456",
        password: "NewPassword123@",
      })
      .expect(HTTP_STATUS_CODE.TOO_MANY_REQUESTS);

    expect(res.body.message).toBe(
      "Too many verification attempts. Please try again later.",
    );
  });

  it("allows reset after the retry window expires", async () => {
    await createUser({
      password_otp_hash: await hashPassword("123456"),
      password_otp_expiry: new Date(Date.now() + 60_000),
      password_otp_retry_count: 5,
      password_otp_retry_window_start: new Date(Date.now() - 16 * 60_000),
    });

    await request(app)
      .post("/api/v1/auth/reset-password")
      .send({
        email: payload.email,
        otp: "123456",
        password: "NewPassword123@",
      })
      .expect(HTTP_STATUS_CODE.OK);

    const user = await User.findOne({ email: payload.email }).select(
      "+password_hash +password_otp_retry_count +password_otp_retry_window_start",
    );
    expect(await comparePassword("NewPassword123@", user!.password_hash)).toBe(
      true,
    );
    expect(user?.password_otp_retry_count).toBe(0);
    expect(user?.password_otp_retry_window_start).toBeUndefined();
  });

  it("rejects an expired reset code", async () => {
    await createUser({
      password_otp_hash: await hashPassword("123456"),
      password_otp_expiry: new Date(Date.now() - 60_000),
    });

    const res = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({
        email: payload.email,
        otp: "123456",
        password: "NewPassword123@",
      })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe("Invalid or expired verification code.");
  });
});

describe("POST /change-password", () => {
  it("requires authentication", async () => {
    const res = await request(app)
      .post("/api/v1/auth/change-password")
      .send({
        current_password: payloadWithPassword.password,
        new_password: "NewPassword123@",
      })
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);

    expect(res.body.message).toBe(
      "Authentication required. Please log in to continue.",
    );
  });

  it("rejects an incorrect current password", async () => {
    await createUser({ email_verified: true });
    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: payloadWithPassword.password });

    const res = await request(app)
      .post("/api/v1/auth/change-password")
      .set("Cookie", cookie(login.headers["set-cookie"], ACCESS_TOKEN)!)
      .send({
        current_password: "WrongPassword123",
        new_password: "NewPassword123@",
      })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe(
      "The current password you entered is incorrect.",
    );
  });

  it("changes the password for an authenticated user", async () => {
    await createUser({ email_verified: true });
    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: payloadWithPassword.password });

    const res = await request(app)
      .post("/api/v1/auth/change-password")
      .set("Cookie", cookie(login.headers["set-cookie"], ACCESS_TOKEN)!)
      .send({
        current_password: payloadWithPassword.password,
        new_password: "NewPassword123@",
      })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.message).toBe("Password changed successfully");
    await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: "NewPassword123@" })
      .expect(HTTP_STATUS_CODE.OK);
    await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: payloadWithPassword.password })
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);
  });
});

describe("POST /refresh-token", () => {
  it("replaces the access cookie with a valid refresh cookie", async () => {
    await createUser({ email_verified: true });
    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: payloadWithPassword.password });

    const res = await request(app)
      .post("/api/v1/auth/refresh-token")
      .set("Cookie", cookie(login.headers["set-cookie"], REFRESH_TOKEN)!)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.message).toBe("Access Token updated successfully");
    expect(cookie(res.headers["set-cookie"], ACCESS_TOKEN)).toBeTruthy();
    expect(cookie(res.headers["set-cookie"], REFRESH_TOKEN)).toBeUndefined();
    const refreshedAccessCookie = cookie(
      res.headers["set-cookie"],
      ACCESS_TOKEN,
    );
    const protectedResponse = await request(app)
      .post("/api/v1/auth/change-password")
      .set("Cookie", refreshedAccessCookie!)
      .send({
        current_password: "WrongPassword123",
        new_password: "NewPassword123@",
      })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);
    expect(protectedResponse.body.message).toBe(
      "The current password you entered is incorrect.",
    );
  });

  it("rejects missing and invalid refresh tokens", async () => {
    await request(app)
      .post("/api/v1/auth/refresh-token")
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);
    await request(app)
      .post("/api/v1/auth/refresh-token")
      .set("Cookie", `${REFRESH_TOKEN}=invalid`)
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);
  });

  it("rejects an expired refresh token", async () => {
    const user = await createUser();
    const expiredToken = createToken(
      user.id,
      user.email,
      user.role,
      env.JWT_REFRESH_TOKEN_SECRET,
      -1,
    );

    const res = await request(app)
      .post("/api/v1/auth/refresh-token")
      .set("Cookie", `${REFRESH_TOKEN}=${expiredToken}`)
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);

    expect(res.body.message).toBe("Invalid or expired token.");
  });

  it("rejects a refresh token after its user is deleted", async () => {
    await createUser({ email_verified: true });
    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: payloadWithPassword.password });
    await User.deleteOne({ email: payload.email });

    const res = await request(app)
      .post("/api/v1/auth/refresh-token")
      .set("Cookie", cookie(login.headers["set-cookie"], REFRESH_TOKEN)!)
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);

    expect(res.body.message).toBe("Invalid or expired token.");
  });
});

describe("POST /resend-verification-code", () => {
  it("sends a new code to an unverified user", async () => {
    await createUser();

    await request(app)
      .post("/api/v1/auth/resend-verification-code")
      .send({ email: payload.email })
      .expect(HTTP_STATUS_CODE.OK);

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: payload.email,
        subject: "Resent Verification Code",
      }),
    );
    const user = await User.findOne({ email: payload.email }).select(
      "+verification_otp_hash",
    );
    expect(user?.verification_otp_hash).toBeTruthy();
  });

  it("does not send to unknown, verified, or recently sent accounts", async () => {
    await createUser({ verification_otp_last_requested: new Date() });

    for (const email of [payload.email, "unknown@mail.com"]) {
      await request(app)
        .post("/api/v1/auth/resend-verification-code")
        .send({ email })
        .expect(HTTP_STATUS_CODE.OK);
    }
    await User.updateOne(
      { email: payload.email },
      {
        $set: { email_verified: true },
        $unset: { verification_otp_last_requested: 1 },
      },
    );
    const verifiedUser = await User.findOne({ email: payload.email }).select(
      "+email_verified +verification_otp_last_requested",
    );
    expect(verifiedUser?.email_verified).toBe(true);
    expect(verifiedUser?.verification_otp_last_requested).toBeUndefined();
    await request(app)
      .post("/api/v1/auth/resend-verification-code")
      .send({ email: payload.email })
      .expect(HTTP_STATUS_CODE.OK);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("POST /logout", () => {
  it("clears both authentication cookies", async () => {
    const res = await request(app)
      .post("/api/v1/auth/logout")
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.message).toBe("Logged out successfully");
    expect(cookie(res.headers["set-cookie"], ACCESS_TOKEN)).toBe(
      `${ACCESS_TOKEN}=`,
    );
    expect(cookie(res.headers["set-cookie"], REFRESH_TOKEN)).toBe(
      `${REFRESH_TOKEN}=`,
    );
    for (const name of [ACCESS_TOKEN, REFRESH_TOKEN]) {
      const header = cookieHeader(res.headers["set-cookie"], name);
      const expiry = header?.match(/; Expires=([^;]+)/i)?.[1];
      expect(expiry).toBeDefined();
      expect(new Date(expiry!).getTime()).toBeLessThan(Date.now());
    }
  });
});
