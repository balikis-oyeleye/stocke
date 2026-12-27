import mongoose, { HydratedDocument, InferSchemaType } from "mongoose";

const productsSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    image: {
      type: String,
      trim: true,
    },
    price: {
      type: mongoose.Schema.Types.Decimal128,
    },
    quantity: {
      type: Number,
    },
    category_id: {
      type: mongoose.Schema.Types.ObjectId,
    },
    seller_id: {
      type: mongoose.Schema.Types.ObjectId,
    },
  },
  {
    timestamps: true,
  },
);

export const Product = mongoose.model("Product", productsSchema);

export type IProduct = InferSchemaType<typeof productsSchema>;

export type ProductDocument = HydratedDocument<IProduct>;
