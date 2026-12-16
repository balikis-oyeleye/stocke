import type { UserDocument } from "../modules/user/user.model.js";

export type AuthenticatedUser = Pick<
  UserDocument,
  "_id" | "first_name" | "last_name" | "email" | "role" | "image"
>;

declare global {
  namespace Express {
    interface User extends AuthenticatedUser {}
  }
}

export {};
