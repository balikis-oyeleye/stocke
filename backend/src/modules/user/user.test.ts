import request from "supertest";
import { app } from "../../app";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { createAuthenticatedUser } from "../../helpers/test";

const user = {
  first_name: "Jane",
  last_name: "Doe",
  email: "test@mail.com",
  role: "Seller" as const,
};

describe("GET /me", () => {
  it("returns authenticated user details", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);

    const res = await request(app)
      .get("/api/v1/users/me")
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toStrictEqual({
      ...user,
      _id: createdUser.id,
    });
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("rejects unauthenticated requests", async () => {
    await request(app)
      .get("/api/v1/users/me")
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);
  });

  it("returns an authenticated customer", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser({
      ...user,
      role: "Customer",
    });

    const res = await request(app)
      .get("/api/v1/users/me")
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toStrictEqual({
      ...user,
      role: "Customer",
      _id: createdUser.id,
    });
  });

  it("returns the profile image when available", async () => {
    const image = "https://example.com/profile.jpg";
    const { createdUser, accessToken } = await createAuthenticatedUser({
      ...user,
      image,
    });

    const res = await request(app)
      .get("/api/v1/users/me")
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toStrictEqual({
      ...user,
      image,
      _id: createdUser.id,
    });
  });
});
