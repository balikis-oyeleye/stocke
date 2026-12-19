import { cleanUserData } from "../../helpers/user";
import { AuthenticatedUser } from "../../types/express";
import { AppError } from "../../utils/error";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { User } from "./user.model";
import { updateUserSchema } from "./user.schema";
import { z } from "zod";

export const updateUserService = async (
  payload: z.infer<typeof updateUserSchema>,
  userId?: AuthenticatedUser["_id"],
  image?: string,
) => {
  if (!userId)
    throw new AppError("User not found", HTTP_STATUS_CODE.UNAUTHORIZED);

  const allowedUpdates = {
    ...(payload.first_name && { first_name: payload.first_name }),
    ...(payload.last_name && { last_name: payload.last_name }),
    ...(image && { image }),
  };

  if (Object.keys(allowedUpdates).length === 0)
    throw new AppError(
      "No valid fields provided for update",
      HTTP_STATUS_CODE.BAD_REQUEST,
    );

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $set: allowedUpdates },
    {
      new: true,
      runValidators: true,
    },
  );

  if (!updatedUser)
    throw new AppError("User not found", HTTP_STATUS_CODE.NOT_FOUND);

  return cleanUserData(updatedUser);
};
