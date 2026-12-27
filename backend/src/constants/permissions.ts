import { ROLE } from "../types/user";

export type Permission =
  | "product:create"
  | "product:read"
  | "product:update"
  | "product:delete"
  | "product:customer-read";

export const ROLE_PERMISSIONS = new Map<ROLE, Permission[]>([
  [
    "Seller",
    ["product:create", "product:read", "product:update", "product:delete"],
  ],
  ["Customer", ["product:customer-read"]],
]);
