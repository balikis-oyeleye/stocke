import { ROLE } from "../types/user";

export type Permission = "product:create" | "product:read";

export const ROLE_PERMISSIONS = new Map<ROLE, Permission[]>([
  ["Seller", ["product:create", "product:read"]],
  ["Customer", ["product:read"]],
]);
