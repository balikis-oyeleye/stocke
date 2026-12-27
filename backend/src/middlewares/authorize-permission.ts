import { Permission, ROLE_PERMISSIONS } from "../constants/permissions";
import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/error";
import { HTTP_STATUS_CODE } from "../utils/http-status-code";
import { ROLE } from "../types/user";

const hasPermission = (role: ROLE, permission: Permission) => {
  const rolePermissions = ROLE_PERMISSIONS.get(role) ?? [];

  return rolePermissions.includes(permission);
};

export const authorizeUser = (permission: Permission) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new AppError(
        "Authentication Required",
        HTTP_STATUS_CODE.UNAUTHORIZED,
      );
    }

    if (!hasPermission(req.user.role, permission)) {
      throw new AppError(
        "You do not have permission to perform this action.",
        HTTP_STATUS_CODE.FORBIDDEN,
      );
    }

    next();
  };
};
