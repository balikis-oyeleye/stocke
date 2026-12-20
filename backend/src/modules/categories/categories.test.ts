import request from "supertest";
import { app } from "../../app";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { Category } from "./categories.model";

describe("GET /api/v1/categories", () => {
  it("returns all categories when search is omitted", async () => {
    await Category.create([{ name: "Electronics" }, { name: "Furniture" }]);

    const res = await request(app)
      .get("/api/v1/categories")
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.map((category: { name: string }) => category.name)).toEqual(
      expect.arrayContaining(["Electronics", "Furniture"]),
    );
  });

  it("trims search and matches category names without case sensitivity", async () => {
    await Category.create([{ name: "Electronics" }, { name: "Furniture" }]);

    const res = await request(app)
      .get("/api/v1/categories")
      .query({ search: "  ELECT  " })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe("Electronics");
  });

  it("treats regex characters in search as literal text", async () => {
    await Category.create([{ name: "Home.Decor" }, { name: "Furniture" }]);

    const res = await request(app)
      .get("/api/v1/categories")
      .query({ search: "." })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data.map((category: { name: string }) => category.name)).toEqual([
      "Home.Decor",
    ]);
  });

  it("rejects a blank search", async () => {
    const res = await request(app)
      .get("/api/v1/categories")
      .query({ search: "   " })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.success).toBe(false);
    expect(res.body.errors.fieldErrors.search).toContain("Search cannot be empty");
  });

  it("rejects multiple search values", async () => {
    const res = await request(app)
      .get("/api/v1/categories?search=one&search=two")
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.errors.fieldErrors.search).toEqual(
      expect.arrayContaining([expect.any(String)]),
    );
  });

  it("rejects unknown query parameters", async () => {
    const res = await request(app)
      .get("/api/v1/categories")
      .query({ search: "Electronics", sort: "asc" })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.success).toBe(false);
    expect(res.body.errors.formErrors).toEqual(
      expect.arrayContaining([expect.stringContaining("sort")]),
    );
  });
});

describe("GET /api/v1/categories/:id", () => {
  it("returns the requested category", async () => {
    const category = await Category.create({ name: "Electronics" });

    const res = await request(app)
      .get(`/api/v1/categories/${category.id}`)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toMatchObject({
      _id: category.id,
      name: "Electronics",
    });
  });
});
