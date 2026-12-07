import request from "supertest";
import { app } from "./app";

describe("Application Health", () => {
  it("should return a successful health response", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      success: true,
      message: "Server is healthy",
    });
  });
});
