import type { UserDocument } from "../modules/user/user.model.js";

declare global {
  namespace Express {
    interface Request {
      user: UserDocument;
    }
  }
}

export {};
