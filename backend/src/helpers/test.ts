import request from "supertest";
import { app } from "../app";
import { ACCESS_TOKEN } from "../constants/auth";
import { HTTP_STATUS_CODE } from "../utils/http-status-code";
import { hashPassword } from "../utils/encryption";
import { User, type IUser } from "../modules/users/users.model";

export const cookieHeader = (
  headers: string | string[] | undefined,
  name: string,
) =>
  (Array.isArray(headers) ? headers : headers ? [headers] : []).find((header) =>
    header.startsWith(`${name}=`),
  );

export const cookie = (headers: string | string[] | undefined, name: string) =>
  cookieHeader(headers, name)?.split(";")[0];

export const createAuthenticatedUser = async (
  user: Pick<IUser, "first_name" | "last_name" | "email" | "role"> &
    Partial<Pick<IUser, "image">>,
) => {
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
  if (!accessToken) {
    throw new Error("Login did not set an access token cookie");
  }

  return { createdUser, accessToken };
};
