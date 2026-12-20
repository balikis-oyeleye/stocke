import { cleanUserData } from "../../helpers/user";
import { AuthenticatedUser } from "../../types/express";
import { AppError } from "../../utils/error";
import { HTTP_STATUS_CODE } from "../../utils/http-status-code";
import { User, type IUser } from "./users.model";
import { updateUserSchema } from "./users.schema";
import { z } from "zod";
import { deleteImage, uploadImage } from "../../service/image-upload";

export const updateUserService = async (
  payload: z.infer<typeof updateUserSchema>,
  userId?: AuthenticatedUser["_id"],
  image?: Express.Multer.File,
) => {
  if (!userId)
    throw new AppError("User not found", HTTP_STATUS_CODE.UNAUTHORIZED);

  const allowedUpdates: Partial<
    Pick<IUser, "first_name" | "last_name" | "image" | "image_public_id">
  > = {
    ...(payload.first_name && { first_name: payload.first_name }),
    ...(payload.last_name && { last_name: payload.last_name }),
  };

  if (Object.keys(allowedUpdates).length === 0 && !image)
    throw new AppError(
      "No valid fields provided for update",
      HTTP_STATUS_CODE.BAD_REQUEST,
    );

  const currentUser = image
    ? await User.findById(userId).select("+image_public_id")
    : null;
  if (image && !currentUser)
    throw new AppError("User not found", HTTP_STATUS_CODE.NOT_FOUND);

  const uploadedImage = image ? await uploadImage(image) : null;
  if (uploadedImage) {
    allowedUpdates.image = uploadedImage.url;
    allowedUpdates.image_public_id = uploadedImage.publicId;
  }

  let updatedUser;
  try {
    updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: allowedUpdates },
      { new: true, runValidators: true },
    );
    if (!updatedUser)
      throw new AppError("User not found", HTTP_STATUS_CODE.NOT_FOUND);
  } catch (error) {
    if (uploadedImage) {
      try {
        await deleteImage(uploadedImage.publicId);
      } catch (cleanupError) {
        console.error(
          "Failed to remove unassigned profile image",
          cleanupError,
        );
      }
    }
    throw error;
  }

  if (currentUser?.image_public_id) {
    try {
      await deleteImage(currentUser.image_public_id);
    } catch (error) {
      console.error("Failed to remove previous profile image", error);
    }
  }

  return cleanUserData(updatedUser);
};
