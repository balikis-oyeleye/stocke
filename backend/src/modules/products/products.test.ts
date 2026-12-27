import request from "supertest";
import { Types } from "mongoose";
import { app } from "../../app";
import { createAuthenticatedUser } from "../../helpers/test";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { Category } from "../categories/categories.model";
import { Product } from "./products.model";

const seller = {
  first_name: "Jane",
  last_name: "Doe",
  email: "seller@example.com",
  role: "Seller" as const,
};

const productPayload = (categoryId: string) => ({
  name: "  Notebook  ",
  description: "Lined notebook",
  image: "notebook.png",
  price: "12.50",
  quantity: 3,
  category_id: categoryId,
});

describe("POST /api/v1/products", () => {
  it("creates a product owned by the authenticated seller", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });

    const res = await request(app)
      .post("/api/v1/products")
      .set("Cookie", accessToken)
      .send({ ...productPayload(category.id), seller_id: category.id })
      .expect(HTTP_STATUS_CODE.CREATED);

    expect(res.body.message).toBe("Product created successfully");
    expect(res.body.data).toMatchObject({
      name: "Notebook",
      quantity: 3,
      category_id: category.id,
      seller_id: createdUser.id,
    });
    expect(res.body.data.price).toEqual({ $numberDecimal: "12.50" });

    const product = await Product.findById(res.body.data._id);
    expect(product?.seller_id?.toString()).toBe(createdUser.id);
  });

  it("rejects a category that does not exist", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    await category.deleteOne();

    const res = await request(app)
      .post("/api/v1/products")
      .set("Cookie", accessToken)
      .send(productPayload(category.id))
      .expect(HTTP_STATUS_CODE.NOT_FOUND);

    expect(res.body.message).toBe("Category not found");
    expect(await Product.countDocuments()).toBe(0);
  });

  it("rejects a malformed category ID", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);

    const res = await request(app)
      .post("/api/v1/products")
      .set("Cookie", accessToken)
      .send(productPayload("invalid"))
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe("Invalid category ID");
  });

  it("rejects unauthenticated and customer requests", async () => {
    const category = await Category.create({ name: "Stationery" });
    const payload = productPayload(category.id);

    await request(app)
      .post("/api/v1/products")
      .send(payload)
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);

    const { accessToken } = await createAuthenticatedUser({
      ...seller,
      role: "Customer",
    });
    await request(app)
      .post("/api/v1/products")
      .set("Cookie", accessToken)
      .send(payload)
      .expect(HTTP_STATUS_CODE.FORBIDDEN);
  });
});

describe("GET /api/v1/products/:id", () => {
  it("returns the signed-in seller's product", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    const product = await Product.create({
      ...productPayload(category.id),
      seller_id: createdUser.id,
    });

    const res = await request(app)
      .get(`/api/v1/products/${product.id}`)
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.message).toBe("Product fetched successfully");
    expect(res.body.data).toMatchObject({
      _id: product.id,
      name: "Notebook",
      category_id: category.id,
      seller_id: createdUser.id,
    });
  });

  it("does not expose another seller's product", async () => {
    const { createdUser } = await createAuthenticatedUser(seller);
    const { accessToken } = await createAuthenticatedUser({
      ...seller,
      email: "other-seller@example.com",
    });
    const category = await Category.create({ name: "Stationery" });
    const product = await Product.create({
      ...productPayload(category.id),
      seller_id: createdUser.id,
    });

    const res = await request(app)
      .get(`/api/v1/products/${product.id}`)
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.NOT_FOUND);

    expect(res.body.message).toBe("Product not found");
  });

  it("rejects malformed IDs and returns 404 for missing products", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);

    const invalid = await request(app)
      .get("/api/v1/products/invalid")
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);
    expect(invalid.body.message).toBe("Invalid product ID");

    const missing = await request(app)
      .get(`/api/v1/products/${new Types.ObjectId()}`)
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.NOT_FOUND);
    expect(missing.body.message).toBe("Product not found");
  });
});
