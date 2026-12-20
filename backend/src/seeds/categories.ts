import { Category } from "../modules/categories/categories.model";

const categories = [
  {
    name: "Electronics",
  },
  {
    name: "Fashion",
  },
  {
    name: "Health & Beauty",
  },
  {
    name: "Home & Office",
  },
  {
    name: "Computing",
  },
  {
    name: "Groceries",
  },
  {
    name: "Sports & Fitness",
  },
  {
    name: "Baby Products",
  },
];

const seedCategoriesData = async () => {
  try {
    await Category.insertMany(categories);
  } catch (error) {
    return error;
  }
};

void seedCategoriesData();
