import request from "supertest";
import { app } from "../../app";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { createAuthenticatedUser } from "../../helpers/test";
import { User } from "./users.model";
import { cloudinary } from "../../configs/cloudinary";

const uploadState = vi.hoisted(() => ({ fail: false, nextId: 0 }));
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlJcAAAAASUVORK5CYII=",
  "base64",
);

vi.mock("../../configs/cloudinary", async () => {
  const { PassThrough } = await import("node:stream");
  return {
    cloudinary: {
      uploader: {
        destroy: vi.fn().mockResolvedValue({ result: "ok" }),
        upload_stream: vi.fn(
          (
            _options: unknown,
            callback: (
              error: Error | null,
              response?: {
                secure_url: string;
                bytes: number;
                public_id: string;
              },
            ) => void,
          ) => {
            const stream = new PassThrough();
            stream.resume();
            stream.on("finish", () => {
              if (uploadState.fail)
                return callback(new Error("Cloudinary unavailable"));
              const publicId = `uploads/profile-${++uploadState.nextId}`;
              callback(null, {
                secure_url: `https://res.cloudinary.com/test/image/upload/${publicId}.png`,
                bytes: 68,
                public_id: publicId,
              });
            });
            return stream;
          },
        ),
      },
    },
  };
});

beforeEach(() => {
  uploadState.fail = false;
  uploadState.nextId = 0;
});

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

  it("rejects unauthenticated image uploads before calling Cloudinary", async () => {
    await request(app)
      .patch("/api/v1/users/me")
      .attach("image", png, {
        filename: "profile.png",
        contentType: "image/png",
      })
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);

    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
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

  it("uploads an image with the profile fields", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);
    const image =
      "https://res.cloudinary.com/test/image/upload/uploads/profile-1.png";

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .field("first_name", "  Janet  ")
      .attach("image", png, {
        filename: "profile.png",
        contentType: "image/png",
      })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toStrictEqual({
      ...user,
      first_name: "Janet",
      image,
      _id: createdUser.id,
    });
    expect(await User.findById(createdUser.id)).toMatchObject({
      first_name: "Janet",
      image,
    });
  });

  it("accepts an image without name changes", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .attach("image", png, {
        filename: "profile.png",
        contentType: "image/png",
      })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toMatchObject({
      ...user,
      image:
        "https://res.cloudinary.com/test/image/upload/uploads/profile-1.png",
    });
    expect((await User.findById(createdUser.id))?.image).toBe(
      res.body.data.image,
    );
  });

  it("rejects unsupported image types", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .attach("image", Buffer.from("text"), {
        filename: "profile.txt",
        contentType: "text/plain",
      })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe("Only JPEG and PNG images are allowed");
    expect((await User.findById(createdUser.id))?.image).toBeUndefined();
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it("rejects invalid profile fields without uploading", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .field("first_name", "J")
      .attach("image", png, {
        filename: "profile.png",
        contentType: "image/png",
      })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.errors.fieldErrors.first_name).toEqual([
      expect.any(String),
    ]);
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    expect((await User.findById(createdUser.id))?.image).toBeUndefined();
  });

  it("rejects files with a spoofed image MIME type", async () => {
    const { accessToken } = await createAuthenticatedUser(user);

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .attach("image", Buffer.from("not an image"), {
        filename: "profile.png",
        contentType: "image/png",
      })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe("Invalid image file");
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it("replaces an owned image and deletes the old asset", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);
    await User.updateOne(
      { _id: createdUser.id },
      {
        image: "https://res.cloudinary.com/test/old.png",
        image_public_id: "uploads/old",
      },
    );

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .attach("image", png, {
        filename: "profile.png",
        contentType: "image/png",
      })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data.image).toContain("profile-1.png");
    expect(res.body.data).not.toHaveProperty("image_public_id");
    expect(
      await User.findById(createdUser.id).select("+image_public_id"),
    ).toMatchObject({
      image: res.body.data.image,
      image_public_id: "uploads/profile-1",
    });
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith("uploads/old");
  });

  it("preserves the existing image when Cloudinary upload fails", async () => {
    const oldImage = "https://res.cloudinary.com/test/old.png";
    const { createdUser, accessToken } = await createAuthenticatedUser({
      ...user,
      image: oldImage,
    });
    uploadState.fail = true;

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .attach("image", png, {
        filename: "profile.png",
        contentType: "image/png",
      })
      .expect(HTTP_STATUS_CODE.SERVICE_UNAVAILABLE);

    expect(res.body.message).toBe("Unable to upload image");
    expect((await User.findById(createdUser.id))?.image).toBe(oldImage);
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
  });

  it("deletes the new asset when the database update fails", async () => {
    const oldImage = "https://res.cloudinary.com/test/old.png";
    const { createdUser, accessToken } = await createAuthenticatedUser({
      ...user,
      image: oldImage,
    });
    const update = vi
      .spyOn(User, "findByIdAndUpdate")
      .mockRejectedValueOnce(new Error("Database failed"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      await request(app)
        .patch("/api/v1/users/me")
        .set("Cookie", accessToken)
        .attach("image", png, {
          filename: "profile.png",
          contentType: "image/png",
        })
        .expect(HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR);

      expect((await User.findById(createdUser.id))?.image).toBe(oldImage);
      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "uploads/profile-1",
      );
    } finally {
      update.mockRestore();
      log.mockRestore();
    }
  });

  it("replaces an external image without deleting it from Cloudinary", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser({
      ...user,
      image: "https://lh3.googleusercontent.com/profile.jpg",
    });

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .attach("image", png, {
        filename: "profile.png",
        contentType: "image/png",
      })
      .expect(HTTP_STATUS_CODE.OK);

    expect((await User.findById(createdUser.id))?.image).toBe(
      res.body.data.image,
    );
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
  });

  it("keeps the new image when removing the previous asset fails", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);
    await User.updateOne(
      { _id: createdUser.id },
      {
        image: "https://res.cloudinary.com/test/old.png",
        image_public_id: "uploads/old",
      },
    );
    vi.mocked(cloudinary.uploader.destroy).mockRejectedValueOnce(
      new Error("Delete failed"),
    );
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const res = await request(app)
        .patch("/api/v1/users/me")
        .set("Cookie", accessToken)
        .attach("image", png, {
          filename: "profile.png",
          contentType: "image/png",
        })
        .expect(HTTP_STATUS_CODE.OK);

      expect((await User.findById(createdUser.id))?.image).toBe(
        res.body.data.image,
      );
      expect(log).toHaveBeenCalledWith(
        "Failed to remove previous profile image",
        expect.any(Error),
      );
    } finally {
      log.mockRestore();
    }
  });

  it("rejects images larger than 5 MB", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(user);

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Cookie", accessToken)
      .attach("image", Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: "profile.png",
        contentType: "image/png",
      })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe("Image must be 5 MB or smaller");
    expect((await User.findById(createdUser.id))?.image).toBeUndefined();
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
    [
      { first_name: "Janet" },
      { first_name: "Janet", last_name: user.last_name },
    ],
    [
      { last_name: "Smith" },
      { first_name: user.first_name, last_name: "Smith" },
    ],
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

      expect(res.body.message).toBe("No valid fields provided for update");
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
