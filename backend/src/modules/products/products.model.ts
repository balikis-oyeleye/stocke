import mongoose, { HydratedDocument, InferSchemaType } from "mongoose";

const productsSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      required: true,
    },
    description: {
      type: String,
      trim: true,
    },
    image: {
      type: String,
      trim: true,
    },
    image_public_id: {
      type: String,
      select: false,
    },
    price: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [0, "Quantity cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Quantity must be an integer",
      },
    },
    category_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    seller_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

productsSchema.set("toJSON", {
  transform: (_document, product) => {
    const { image_public_id: _imagePublicId, ...publicProduct } = product;
    return {
      ...publicProduct,
      ...(product.price != null && { price: product.price.toString() }),
    };
  },
});

export const Product = mongoose.model("Product", productsSchema);

export type IProduct = InferSchemaType<typeof productsSchema>;

export type ProductDocument = HydratedDocument<IProduct>;
