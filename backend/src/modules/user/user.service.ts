import { AuthenticatedUser } from "../../types/express";
import { AppError } from "../../utils/error";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { User } from "./user.model";
import { updateUserSchema } from "./user.schema";
import { z } from "zod";

export const updateUserService = async (
  payload: z.infer<typeof updateUserSchema>,
  userId?: AuthenticatedUser["_id"],
) => {
  if (!userId) throw new AppError("User not found", HTTP_STATUS_CODE.NOT_FOUND);

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $set: payload },
    {
      new: true,
      runValidators: true,
    },
  );

  if (!updatedUser)
    throw new AppError("User not found", HTTP_STATUS_CODE.NOT_FOUND);

  return updatedUser;
};
