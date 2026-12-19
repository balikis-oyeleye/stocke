import { Request, Response } from "express";
import { responseHandler } from "../../helpers/response-handler";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { ValidatedRequest } from "../../types/request";
import { updateUserSchema } from "./user.schema";
import { updateUserService } from "./user.service";

export const getUserDetails = (req: Request, res: Response) => {
  const user = req.user;

  res.set("Cache-Control", "no-store");

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "User retrieved successfully",
    { data: user },
  );
};

export const updateUserDetails = async (
  req: ValidatedRequest<typeof updateUserSchema>,
  res: Response,
) => {
  const update = await updateUserService(req.body, req?.user?._id, req.file?.path);

  return responseHandler(
    res,
    true,
    HTTP_STATUS_CODE.OK,
    "User updated successfully",
    { data: update },
  );
};
