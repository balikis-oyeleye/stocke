import request from "supertest";
import { Types } from "mongoose";
import { app } from "../../app";
import { createAuthenticatedUser } from "../../helpers/test";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { Category } from "../categories/categories.model";
import { Product } from "./products.model";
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
              response?: { secure_url: string; public_id: string },
            ) => void,
          ) => {
            const stream = new PassThrough();
            stream.resume();
            stream.on("finish", () => {
              if (uploadState.fail) {
                callback(new Error("Cloudinary unavailable"));
                return;
              }
              const publicId = `uploads/product-${++uploadState.nextId}`;
              callback(null, {
                secure_url: `https://res.cloudinary.com/test/image/upload/${publicId}.png`,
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

const seller = {
  first_name: "Jane",
  last_name: "Doe",
  email: "seller@example.com",
  role: "Seller" as const,
};

const productPayload = (categoryId: string) => ({
  name: "  Notebook  ",
  description: "Lined notebook",
  price: "12.50",
  quantity: 3,
  category_id: categoryId,
});

describe("product model quantity validation", () => {
  it("rejects fractional quantities on direct creation and validated updates", async () => {
    const { createdUser } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    const payload = { ...productPayload(category.id), seller_id: createdUser.id };

    await expect(Product.create({ ...payload, quantity: 2.5 })).rejects.toThrow(
      "Quantity must be an integer",
    );

    const product = await Product.create(payload);
    await expect(
      Product.findByIdAndUpdate(
        product.id,
        { $set: { quantity: 2.5 } },
        { runValidators: true },
      ),
    ).rejects.toThrow("Quantity must be an integer");
    expect((await Product.findById(product.id))?.quantity).toBe(3);
  });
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
    expect(res.body.data.price).toBe("12.50");

    const product = await Product.findById(res.body.data._id);
    expect(product?.seller_id?.toString()).toBe(createdUser.id);
    expect(product?.price).toBeInstanceOf(Types.Decimal128);
    expect(product?.price?.toString()).toBe("12.50");
  });

  it("accepts zero price and quantity without an image", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    const payload = productPayload(category.id);

    const res = await request(app)
      .post("/api/v1/products")
      .set("Cookie", accessToken)
      .send({ ...payload, price: "0", quantity: 0 })
      .expect(HTTP_STATUS_CODE.CREATED);

    expect(res.body.data.image).toBeUndefined();
    expect(res.body.data.price).toBe("0");
    expect(res.body.data.quantity).toBe(0);
  });

  it("rejects invalid product fields", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });

    for (const [field, value] of [
      ["name", "   "],
      ["description", "   "],
      ["price", "-0.01"],
      ["price", -1],
      ["price", 12.5],
      ["quantity", -1],
      ["quantity", 1.5],
    ] as const) {
      const res = await request(app)
        .post("/api/v1/products")
        .set("Cookie", accessToken)
        .send({ ...productPayload(category.id), [field]: value })
        .expect(HTTP_STATUS_CODE.BAD_REQUEST);

      expect(res.body.errors.fieldErrors).toHaveProperty(
        field,
        expect.arrayContaining([expect.any(String)]),
      );
    }

    expect(await Product.countDocuments()).toBe(0);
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
    expect(res.body.data.price).toBe("12.50");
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

describe("GET /api/v1/products", () => {
  it("returns only the signed-in seller's products", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const { createdUser: otherSeller } = await createAuthenticatedUser({
      ...seller,
      email: "other-seller@example.com",
    });
    const category = await Category.create({ name: "Stationery" });
    const ownProducts = await Product.create([
      { ...productPayload(category.id), name: "Notebook", seller_id: createdUser.id },
      { ...productPayload(category.id), name: "Pencil", seller_id: createdUser.id },
    ]);
    await Product.create({
      ...productPayload(category.id),
      name: "Other seller's product",
      seller_id: otherSeller.id,
    });

    const res = await request(app)
      .get("/api/v1/products")
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.map((product: { price: string }) => product.price)).toEqual([
      "12.50",
      "12.50",
    ]);
    expect(res.body.data.map((product: { _id: string }) => product._id)).toEqual(
      expect.arrayContaining(ownProducts.map((product) => product.id)),
    );
    expect(res.body.pagination).toEqual({ page: 1, limit: 10, total: 2, totalPages: 1 });
  });

  it("returns an empty list when a seller has no products", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);

    const res = await request(app)
      .get("/api/v1/products")
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data).toEqual([]);
    expect(res.body.pagination).toEqual({ page: 1, limit: 10, total: 0, totalPages: 0 });
  });

  it("paginates the seller's filtered, sorted products", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const { createdUser: otherSeller } = await createAuthenticatedUser({
      ...seller,
      email: "other-seller@example.com",
    });
    const [stationery, electronics] = await Category.create([
      { name: "Stationery" },
      { name: "Electronics" },
    ]);
    await Product.create([
      { ...productPayload(stationery.id), name: "Book", seller_id: createdUser.id },
      { ...productPayload(stationery.id), name: "Pen", seller_id: createdUser.id },
      { ...productPayload(stationery.id), name: "Ruler", seller_id: createdUser.id },
      { ...productPayload(electronics.id), name: "Cable", seller_id: createdUser.id },
      { ...productPayload(stationery.id), name: "Other", seller_id: otherSeller.id },
    ]);

    const res = await request(app)
      .get("/api/v1/products")
      .set("Cookie", accessToken)
      .query({ category: stationery.id, sort: "name", page: "2", limit: "2" })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data.map((product: { name: string }) => product.name)).toEqual(["Ruler"]);
    expect(res.body.pagination).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });
});

describe("GET /api/v1/products/customer", () => {
  it("returns products from all sellers to a customer", async () => {
    const { createdUser } = await createAuthenticatedUser(seller);
    const { createdUser: otherSeller } = await createAuthenticatedUser({
      ...seller,
      email: "other-seller@example.com",
    });
    const { accessToken } = await createAuthenticatedUser({
      ...seller,
      email: "customer@example.com",
      role: "Customer",
    });
    const category = await Category.create({ name: "Stationery" });
    const products = await Product.create([
      { ...productPayload(category.id), name: "Notebook", seller_id: createdUser.id },
      { ...productPayload(category.id), name: "Pencil", seller_id: otherSeller.id },
    ]);

    const res = await request(app)
      .get("/api/v1/products/customer")
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data.map((product: { _id: string }) => product._id)).toEqual(
      expect.arrayContaining(products.map((product) => product.id)),
    );
    expect(res.body.data.map((product: { price: string }) => product.price)).toEqual([
      "12.50",
      "12.50",
    ]);
    expect(res.body.pagination).toEqual({ page: 1, limit: 10, total: 2, totalPages: 1 });
  });

  it("returns an empty list and enforces customer access", async () => {
    const { accessToken } = await createAuthenticatedUser({
      ...seller,
      role: "Customer",
    });

    const res = await request(app)
      .get("/api/v1/products/customer")
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.OK);
    expect(res.body.data).toEqual([]);
    expect(res.body.pagination).toEqual({ page: 1, limit: 10, total: 0, totalPages: 0 });

    await request(app)
      .get("/api/v1/products/customer")
      .expect(HTTP_STATUS_CODE.UNAUTHORIZED);
  });

  it("paginates filtered products across sellers", async () => {
    const { createdUser: firstSeller } = await createAuthenticatedUser(seller);
    const { createdUser: secondSeller } = await createAuthenticatedUser({
      ...seller,
      email: "other-seller@example.com",
    });
    const { accessToken } = await createAuthenticatedUser({
      ...seller,
      email: "customer@example.com",
      role: "Customer",
    });
    const category = await Category.create({ name: "Stationery" });
    await Product.create([
      { ...productPayload(category.id), name: "Book", price: "5.00", seller_id: firstSeller.id },
      { ...productPayload(category.id), name: "Pen", price: "10.00", seller_id: secondSeller.id },
      { ...productPayload(category.id), name: "Ruler", price: "15.00", seller_id: firstSeller.id },
      { ...productPayload(category.id), name: "Tape", price: "20.00", seller_id: secondSeller.id },
    ]);

    const res = await request(app)
      .get("/api/v1/products/customer")
      .set("Cookie", accessToken)
      .query({ minPrice: "10.00", sort: "name", page: "2", limit: "2" })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data.map((product: { name: string }) => product.name)).toEqual(["Tape"]);
    expect(res.body.pagination).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });

    const pastEnd = await request(app)
      .get("/api/v1/products/customer")
      .set("Cookie", accessToken)
      .query({ page: "3", limit: "2" })
      .expect(HTTP_STATUS_CODE.OK);
    expect(pastEnd.body.data).toEqual([]);
    expect(pastEnd.body.pagination).toEqual({ page: 3, limit: 2, total: 4, totalPages: 2 });
  });
});

describe("product list sorting and filtering", () => {
  it("searches seller and customer products by literal, case-insensitive name", async () => {
    const { createdUser, accessToken: sellerToken } = await createAuthenticatedUser(seller);
    const { createdUser: otherSeller } = await createAuthenticatedUser({
      ...seller,
      email: "other-seller@example.com",
    });
    const { accessToken: customerToken } = await createAuthenticatedUser({
      ...seller,
      email: "customer@example.com",
      role: "Customer",
    });
    const category = await Category.create({ name: "Stationery" });
    await Product.create([
      { ...productPayload(category.id), name: "A.B Notebook", seller_id: createdUser.id },
      { ...productPayload(category.id), name: "A.B Binder", seller_id: otherSeller.id },
      { ...productPayload(category.id), name: "AxB Pen", seller_id: createdUser.id },
    ]);

    const sellerResult = await request(app)
      .get("/api/v1/products")
      .set("Cookie", sellerToken)
      .query({ search: "  a.b  " })
      .expect(HTTP_STATUS_CODE.OK);
    expect(sellerResult.body.data.map((product: { name: string }) => product.name)).toEqual(["A.B Notebook"]);
    expect(sellerResult.body.pagination.total).toBe(1);

    const customerResult = await request(app)
      .get("/api/v1/products/customer")
      .set("Cookie", customerToken)
      .query({ search: "  A.B  ", sort: "name", limit: "1", page: "2" })
      .expect(HTTP_STATUS_CODE.OK);
    expect(customerResult.body.data.map((product: { name: string }) => product.name)).toEqual(["A.B Notebook"]);
    expect(customerResult.body.pagination).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 });
  });

  it("sorts seller products by name, price, and quantity", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    await Product.create([
      { ...productPayload(category.id), name: "Pencil", price: "5.00", quantity: 8, seller_id: createdUser.id },
      { ...productPayload(category.id), name: "Book", price: "20.00", quantity: 2, seller_id: createdUser.id },
      { ...productPayload(category.id), name: "Ruler", price: "10.00", quantity: 5, seller_id: createdUser.id },
    ]);

    for (const [sort, sortOrder, expected] of [
      ["name", "asc", ["Book", "Pencil", "Ruler"]],
      ["price", "desc", ["Book", "Ruler", "Pencil"]],
      ["quantity", "asc", ["Book", "Ruler", "Pencil"]],
    ] as const) {
      const res = await request(app)
        .get("/api/v1/products")
        .set("Cookie", accessToken)
        .query({ sort, sortOrder })
        .expect(HTTP_STATUS_CODE.OK);
      expect(res.body.data.map((product: { name: string }) => product.name)).toEqual(expected);
    }
  });

  it("filters customer products by category IDs and inclusive price bounds", async () => {
    const { createdUser } = await createAuthenticatedUser(seller);
    const { accessToken } = await createAuthenticatedUser({
      ...seller,
      email: "customer@example.com",
      role: "Customer",
    });
    const [stationery, electronics] = await Category.create([
      { name: "Stationery" },
      { name: "Electronics" },
    ]);
    await Product.create([
      { ...productPayload(stationery.id), name: "Pencil", price: "5.00", seller_id: createdUser.id },
      { ...productPayload(stationery.id), name: "Book", price: "10.00", seller_id: createdUser.id },
      { ...productPayload(electronics.id), name: "Cable", price: "20.00", seller_id: createdUser.id },
    ]);

    const singleCategory = await request(app)
      .get("/api/v1/products/customer")
      .set("Cookie", accessToken)
      .query({ category: stationery.id, minPrice: "10.00", maxPrice: "20.00" })
      .expect(HTTP_STATUS_CODE.OK);
    expect(singleCategory.body.data.map((product: { name: string }) => product.name)).toEqual(["Book"]);

    const multipleCategories = await request(app)
      .get("/api/v1/products/customer")
      .set("Cookie", accessToken)
      .query({ category: [stationery.id, electronics.id], minPrice: "10.00", maxPrice: "20.00", sort: "price", sortOrder: "desc" })
      .expect(HTTP_STATUS_CODE.OK);
    expect(multipleCategories.body.data.map((product: { name: string }) => product.name)).toEqual(["Cable", "Book"]);
  });

  it("filters seller and customer lists by inclusive quantity bounds", async () => {
    const { createdUser, accessToken: sellerToken } = await createAuthenticatedUser(seller);
    const { accessToken: customerToken } = await createAuthenticatedUser({
      ...seller,
      email: "customer@example.com",
      role: "Customer",
    });
    const category = await Category.create({ name: "Stationery" });
    await Product.create([
      { ...productPayload(category.id), name: "Empty", quantity: 0, seller_id: createdUser.id },
      { ...productPayload(category.id), name: "Low", quantity: 3, seller_id: createdUser.id },
      { ...productPayload(category.id), name: "High", quantity: 10, seller_id: createdUser.id },
    ]);

    const sellerResult = await request(app)
      .get("/api/v1/products")
      .set("Cookie", sellerToken)
      .query({ minQuantity: "3", maxQuantity: "10", sort: "quantity" })
      .expect(HTTP_STATUS_CODE.OK);
    expect(sellerResult.body.data.map((product: { name: string }) => product.name)).toEqual(["Low", "High"]);

    const customerResult = await request(app)
      .get("/api/v1/products/customer")
      .set("Cookie", customerToken)
      .query({ minQuantity: "0", maxQuantity: "3", sort: "quantity" })
      .expect(HTTP_STATUS_CODE.OK);
    expect(customerResult.body.data.map((product: { name: string }) => product.name)).toEqual(["Empty", "Low"]);
  });

  it("rejects invalid list query parameters", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);

    for (const query of [
      { sort: "createdAt" },
      { sort: "price", sortOrder: "up" },
      { sortOrder: "desc" },
      { search: "   " },
      { search: "x".repeat(101) },
      { category: "invalid" },
      { minPrice: "not-a-price" },
      { minPrice: "-1" },
      { maxPrice: "-0.01" },
      { minQuantity: "abc" },
      { minQuantity: "-10" },
      { minQuantity: "2.5" },
      { maxQuantity: "-1" },
      { maxQuantity: "2.5" },
      { maxQuantity: "" },
      { minQuantity: "Infinity" },
      { page: "0" },
      { page: "-1" },
      { page: "1.5" },
      { page: "1000001" },
      { limit: "0" },
      { limit: "1.5" },
      { limit: "101" },
      { unknown: "value" },
    ]) {
      const res = await request(app)
        .get("/api/v1/products")
        .set("Cookie", accessToken)
        .query(query)
        .expect(HTTP_STATUS_CODE.BAD_REQUEST);
      expect(res.body.success).toBe(false);
    }
  });

  it("rejects quantity and exact decimal price ranges with minimum above maximum", async () => {
    const { accessToken: sellerToken } = await createAuthenticatedUser(seller);
    const { accessToken: customerToken } = await createAuthenticatedUser({
      ...seller,
      email: "customer@example.com",
      role: "Customer",
    });

    const quantity = await request(app)
      .get("/api/v1/products")
      .set("Cookie", sellerToken)
      .query({ minQuantity: "5", maxQuantity: "2" })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);
    expect(quantity.body.errors.fieldErrors.maxQuantity).toContain(
      "maxQuantity must be at least minQuantity",
    );

    for (const [minPrice, maxPrice] of [
      ["5000", "1000"],
      ["1.000000000000000000000000000000002", "1.000000000000000000000000000000001"],
    ]) {
      const price = await request(app)
        .get("/api/v1/products/customer")
        .set("Cookie", customerToken)
        .query({ minPrice, maxPrice })
        .expect(HTTP_STATUS_CODE.BAD_REQUEST);
      expect(price.body.errors.fieldErrors.maxPrice).toContain(
        "maxPrice must be at least minPrice",
      );
    }
  });
});

describe("DELETE /api/v1/products/:id", () => {
  it("is unavailable while product deletion is unimplemented", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    const product = await Product.create({
      ...productPayload(category.id),
      seller_id: createdUser.id,
    });

    await request(app)
      .delete(`/api/v1/products/${product.id}`)
      .set("Cookie", accessToken)
      .expect(HTTP_STATUS_CODE.NOT_FOUND);
    expect(await Product.exists({ _id: product.id })).not.toBeNull();
  });
});

describe("PATCH /api/v1/products/:id", () => {
  it("updates the seller's product and returns the saved fields", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const [oldCategory, newCategory] = await Category.create([
      { name: "Stationery" },
      { name: "Electronics" },
    ]);
    const product = await Product.create({
      ...productPayload(oldCategory.id),
      seller_id: createdUser.id,
    });

    const res = await request(app)
      .patch(`/api/v1/products/${product.id}`)
      .set("Cookie", accessToken)
      .send({
        name: "  New notebook  ",
        price: "25.75",
        quantity: 0,
        category_id: newCategory.id,
        seller_id: newCategory.id,
      })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.message).toBe("Product updated successfully");
    expect(res.body.data).toMatchObject({
      _id: product.id,
      name: "New notebook",
      quantity: 0,
      category_id: newCategory.id,
      seller_id: createdUser.id,
      description: "Lined notebook",
    });
    expect(res.body.data.price).toBe("25.75");

    const saved = await Product.findById(product.id);
    expect(saved?.seller_id?.toString()).toBe(createdUser.id);
    expect(saved?.category_id?.toString()).toBe(newCategory.id);
  });

  it("applies the same field rules to partial updates", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    const product = await Product.create({
      ...productPayload(category.id),
      seller_id: createdUser.id,
    });

    for (const [field, value] of [
      ["name", "   "],
      ["description", ""],
      ["price", "-1"],
      ["price", 12.5],
      ["quantity", 1.5],
    ] as const) {
      const res = await request(app)
        .patch(`/api/v1/products/${product.id}`)
        .set("Cookie", accessToken)
        .send({ [field]: value })
        .expect(HTTP_STATUS_CODE.BAD_REQUEST);

      expect(res.body.errors.fieldErrors).toHaveProperty(
        field,
        expect.arrayContaining([expect.any(String)]),
      );
    }

    expect((await Product.findById(product.id))?.name).toBe("Notebook");
  });

  it("does not update another seller's product", async () => {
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
      .patch(`/api/v1/products/${product.id}`)
      .set("Cookie", accessToken)
      .send({ name: "Changed" })
      .expect(HTTP_STATUS_CODE.NOT_FOUND);

    expect(res.body.message).toBe("Product not found");
    expect((await Product.findById(product.id))?.name).toBe("Notebook");
  });

  it("rejects empty updates and invalid product IDs", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);
    const productId = new Types.ObjectId();

    const empty = await request(app)
      .patch(`/api/v1/products/${productId}`)
      .set("Cookie", accessToken)
      .send({ seller_id: productId.toString() })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);
    expect(empty.body.message).toBe("No valid fields provided for update");

    const invalid = await request(app)
      .patch("/api/v1/products/invalid")
      .set("Cookie", accessToken)
      .send({ name: "Changed" })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);
    expect(invalid.body.message).toBe("Invalid product ID");
  });

  it("rejects invalid or missing replacement categories", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    const product = await Product.create({
      ...productPayload(category.id),
      seller_id: createdUser.id,
    });

    const invalid = await request(app)
      .patch(`/api/v1/products/${product.id}`)
      .set("Cookie", accessToken)
      .send({ category_id: "invalid" })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);
    expect(invalid.body.message).toBe("Invalid category ID");

    const missing = await request(app)
      .patch(`/api/v1/products/${product.id}`)
      .set("Cookie", accessToken)
      .send({ category_id: new Types.ObjectId().toString() })
      .expect(HTTP_STATUS_CODE.NOT_FOUND);
    expect(missing.body.message).toBe("Category not found");
    expect((await Product.findById(product.id))?.category_id?.toString()).toBe(category.id);
  });
});

describe("product image uploads", () => {
  it("does not upload files from unauthorized sellers", async () => {
    const { createdUser } = await createAuthenticatedUser(seller);
    const { accessToken: otherSellerToken } = await createAuthenticatedUser({
      ...seller,
      email: "other-seller@example.com",
    });
    const category = await Category.create({ name: "Stationery" });
    const product = await Product.create({
      ...productPayload(category.id),
      seller_id: createdUser.id,
    });

    await request(app)
      .patch(`/api/v1/products/${product.id}`)
      .set("Cookie", otherSellerToken)
      .attach("image", png, { filename: "product.png", contentType: "image/png" })
      .expect(HTTP_STATUS_CODE.NOT_FOUND);

    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    expect((await Product.findById(product.id))?.image).toBeUndefined();
  });

  it("uploads one image on creation and keeps its public ID private", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });

    const res = await request(app)
      .post("/api/v1/products")
      .set("Cookie", accessToken)
      .field("name", "  Notebook  ")
      .field("description", "Lined notebook")
      .field("price", "12.50")
      .field("quantity", "3")
      .field("category_id", category.id)
      .attach("image", png, { filename: "product.png", contentType: "image/png" })
      .expect(HTTP_STATUS_CODE.CREATED);

    expect(res.body.data).toMatchObject({
      name: "Notebook",
      price: "12.50",
      quantity: 3,
      seller_id: createdUser.id,
      image: "https://res.cloudinary.com/test/image/upload/uploads/product-1.png",
    });
    expect(res.body.data).not.toHaveProperty("image_public_id");
    expect(
      await Product.findById(res.body.data._id).select("+image_public_id"),
    ).toMatchObject({
      image: res.body.data.image,
      image_public_id: "uploads/product-1",
    });
    expect(cloudinary.uploader.upload_stream).toHaveBeenCalledTimes(1);
  });

  it("validates multipart fields before uploading", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });

    await request(app)
      .post("/api/v1/products")
      .set("Cookie", accessToken)
      .field("name", "  ")
      .field("description", "Lined notebook")
      .field("price", "12.50")
      .field("quantity", "3")
      .field("category_id", category.id)
      .attach("image", png, { filename: "product.png", contentType: "image/png" })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it("rejects invalid image bytes without saving a product", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });

    const res = await request(app)
      .post("/api/v1/products")
      .set("Cookie", accessToken)
      .field("name", "Notebook")
      .field("description", "Lined notebook")
      .field("price", "12.50")
      .field("quantity", "3")
      .field("category_id", category.id)
      .attach("image", Buffer.from("not an image"), {
        filename: "product.png",
        contentType: "image/png",
      })
      .expect(HTTP_STATUS_CODE.BAD_REQUEST);

    expect(res.body.message).toBe("Invalid image file");
    expect(await Product.countDocuments()).toBe(0);
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it("cleans up an uploaded image if product creation fails", async () => {
    const { accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    const create = vi.spyOn(Product, "create").mockRejectedValueOnce(new Error("Database failed"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      await request(app)
        .post("/api/v1/products")
        .set("Cookie", accessToken)
        .field("name", "Notebook")
        .field("description", "Lined notebook")
        .field("price", "12.50")
        .field("quantity", "3")
        .field("category_id", category.id)
        .attach("image", png, { filename: "product.png", contentType: "image/png" })
        .expect(HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR);

      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith("uploads/product-1");
    } finally {
      create.mockRestore();
      log.mockRestore();
    }
  });

  it("replaces an image without other field changes and deletes the old asset", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    const product = await Product.create({
      ...productPayload(category.id),
      seller_id: createdUser.id,
      image: "https://res.cloudinary.com/test/old.png",
      image_public_id: "uploads/old",
    });

    const res = await request(app)
      .patch(`/api/v1/products/${product.id}`)
      .set("Cookie", accessToken)
      .attach("image", png, { filename: "product.png", contentType: "image/png" })
      .expect(HTTP_STATUS_CODE.OK);

    expect(res.body.data.image).toContain("product-1.png");
    expect(res.body.data).not.toHaveProperty("image_public_id");
    expect(
      await Product.findById(product.id).select("+image_public_id"),
    ).toMatchObject({
      image: res.body.data.image,
      image_public_id: "uploads/product-1",
    });
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith("uploads/old");
  });

  it("preserves the old image if the upload fails", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    const product = await Product.create({
      ...productPayload(category.id),
      seller_id: createdUser.id,
      image: "https://res.cloudinary.com/test/old.png",
      image_public_id: "uploads/old",
    });
    uploadState.fail = true;

    const res = await request(app)
      .patch(`/api/v1/products/${product.id}`)
      .set("Cookie", accessToken)
      .attach("image", png, { filename: "product.png", contentType: "image/png" })
      .expect(HTTP_STATUS_CODE.SERVICE_UNAVAILABLE);

    expect(res.body.message).toBe("Unable to upload image");
    expect((await Product.findById(product.id))?.image).toBe("https://res.cloudinary.com/test/old.png");
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
  });

  it("removes the new asset if the database update fails", async () => {
    const { createdUser, accessToken } = await createAuthenticatedUser(seller);
    const category = await Category.create({ name: "Stationery" });
    const product = await Product.create({
      ...productPayload(category.id),
      seller_id: createdUser.id,
      image: "https://res.cloudinary.com/test/old.png",
      image_public_id: "uploads/old",
    });
    const update = vi.spyOn(Product, "findOneAndUpdate").mockRejectedValueOnce(new Error("Database failed"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      await request(app)
        .patch(`/api/v1/products/${product.id}`)
        .set("Cookie", accessToken)
        .attach("image", png, { filename: "product.png", contentType: "image/png" })
        .expect(HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR);

      expect((await Product.findById(product.id))?.image).toBe("https://res.cloudinary.com/test/old.png");
      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith("uploads/product-1");
      expect(cloudinary.uploader.destroy).not.toHaveBeenCalledWith("uploads/old");
    } finally {
      update.mockRestore();
      log.mockRestore();
    }
  });
});
