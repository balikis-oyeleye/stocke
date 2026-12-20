import mongoose from "mongoose";
import connectDB from "../configs/db";
import { Category } from "../modules/categories/categories.model";
import { seedCategoriesData } from "./categories";

const seedDatabase = async () => {
  try {
    await connectDB();

    await Category.createIndexes();

    await seedCategoriesData();

    console.log("Database seeding completed successfully");
  } catch (error) {
    console.error("Database seeding failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

void seedDatabase();
