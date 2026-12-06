import type { UserDocument } from "../modules/user/user.model.js";

export type AuthenticatedUser = Pick<
  UserDocument,
  "_id" | "first_name" | "last_name" | "email" | "role"
>;

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
