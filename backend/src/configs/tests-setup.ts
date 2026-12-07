import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

// Mock the email service
vi.mock("../service/email.ts", () => ({
  sendEmail: vi.fn().mockResolvedValue(undefined),
}));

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
