import mongoose, { InferSchemaType, HydratedDocument } from "mongoose";

export const categoriesSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      unique: true,
      trim: true,
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

export const Category = mongoose.model("Category", categoriesSchema);

export type ICategory = InferSchemaType<typeof categoriesSchema>;

export type CategoryDocument = HydratedDocument<ICategory>;
