import { Category } from "../modules/categories/categories.model";

const categories = [
  { name: "Electronics" },
  { name: "Fashion" },
  { name: "Health & Beauty" },
  { name: "Home & Office" },
  { name: "Computing" },
  { name: "Groceries" },
  { name: "Sports & Fitness" },
  { name: "Baby Products" },
];

export const seedCategoriesData = async () => {
  const result = await Category.bulkWrite(
    categories.map((category) => ({
      updateOne: {
        filter: { name: category.name },
        update: {
          $setOnInsert: {
            ...category,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        upsert: true,
        timestamps: false,
      },
    })),
  );

  console.log(`Categories seeded: ${result.upsertedCount} inserted`);
};
