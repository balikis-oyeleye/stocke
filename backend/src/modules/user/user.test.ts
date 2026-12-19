import request from "supertest";
import { app } from "../../app";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { createAuthenticatedUser } from "../../helpers/test";
import { User } from "./user.model";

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

describe("PATCH /me", () => {
  it("requires authentication", async () => {
    await request(app)
      .patch("/api/v1/users/me")
      .send({ first_name: "Janet" })
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);
  });

  it("updates and trims both names", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .send({ first_name: "  Janet  ", last_name: "  Smith  " })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.message).toBe("User updated successfully");
    expect(res.body.data).toStrictEqual({
      ...user,
      first_name: "Janet",
      last_name: "Smith",
      _id: createdUser.id,
    });
    expect(await User.findById(createdUser.id)).toMatchObject({
      first_name: "Janet",
      last_name: "Smith",
    });
  });

  it("returns the same public fields when the user has an image", async () => {
    const image = "https://example.com/profile.jpg";
    const { createdUser, accessToken } = await createAuthenticatedUser({
      ...user,
      image,
    });

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .send({ last_name: "Smith" })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toStrictEqual({
      ...user,
      last_name: "Smith",
      image,
      _id: createdUser.id,
    });
  });

  it.each([
    [{ first_name: "Janet" }, { first_name: "Janet", last_name: user.last_name }],
    [{ last_name: "Smith" }, { first_name: user.first_name, last_name: "Smith" }],
  ])("updates only the supplied name", async (update, expected) => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .send(update)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toMatchObject(expected);
    expect(await User.findById(createdUser.id)).toMatchObject(expected);
  });

  it.each([
    [{ first_name: "J" }, "first_name"],
    [{ last_name: "S".repeat(51) }, "last_name"],
  ])("rejects invalid names", async (update, field) => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .send(update)
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.errors.fieldErrors[field]).toEqual([expect.any(String)]);
    expect(await User.findById(createdUser.id)).toMatchObject(user);
  });

  it.each([{}, { role: "Customer", email: "other@mail.com" }])(
    "rejects updates with no allowed fields",
    async (update) => {
      const { createdUser, accessToken } = await createAuthenticatedUser(user);

      const res = await request(app)
        .patch("/api/v1/users/me")
        .set("Cookie", accessToken)
        .send(update)
        .expect(HTTP_STATUS_CODE.BAD_REQUEST);

      expect(res.body.message).toBe("No valid fields provided for updated");
      expect(await User.findById(createdUser.id)).toMatchObject(user);
    },
  );

  it("ignores fields outside the update schema", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .send({ first_name: "Janet", role: "Customer", email: "other@mail.com" })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toMatchObject({
      first_name: "Janet",
      email: user.email,
      role: user.role,
    });
    expect(await User.findById(createdUser.id)).toMatchObject({
      first_name: "Janet",
      email: user.email,
      role: user.role,
    });
  });
});
