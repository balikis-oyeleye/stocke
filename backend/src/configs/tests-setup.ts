import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import type { RequestHandler } from "express";

// Mock the email service
vi.mock("../service/email.ts", () => ({
  sendEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./rate-limit", () => {
  const passThrough: RequestHandler = (_req, _res, next) => {
    next();
  };

  return {
    limiter: passThrough,
    speedLimiter: passThrough,
    authLimiter: vi.fn(() => passThrough),
  };
});

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri());
}, 60000);

afterEach(async () => {
  const collections = mongoose.connection.collections;

  await Promise.all(
    Object.values(collections).map((collection) => collection.deleteMany({})),
  );

  vi.clearAllMocks();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});
