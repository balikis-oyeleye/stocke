import request from "supertest";
import { app } from "../../app";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { ACCESS_TOKEN } from "../../constants/auth";
import { hashPassword } from "../../utils/encryption";
import { User } from "./user.model";

const user = {
  first_name: "Jane",
  last_name: "Doe",
  email: "test@mail.com",
  role: "Seller" as const,
};

const cookieHeader = (headers: string | string[] | undefined, name: string) =>
  (Array.isArray(headers) ? headers : headers ? [headers] : []).find((header) =>
    header.startsWith(`${name}=`),
  );

const cookie = (headers: string | string[] | undefined, name: string) =>
  cookieHeader(headers, name)?.split(";")[0];

describe("GET /me", () => {
  it("returns authenticated user details", async () => {
    const password = "Password123@";
    const createdUser = await User.create({
      ...user,
      password_hash: await hashPassword(password),
      email_verified: true,
    });

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: user.email, password })
      .expect(HTTP_STATUS_CODE.OK);

    const accessToken = cookie(login.headers["set-cookie"], ACCESS_TOKEN);
    expect(accessToken).toBeTruthy();

    const res = await request(app)
      .get("/api/v1/users/me")
      .set("Cookie", accessToken!)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toStrictEqual({
      ...user,
      _id: createdUser.id,
    });
  });
});
