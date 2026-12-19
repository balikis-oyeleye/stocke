import { cloudinary } from "../configs/cloudinary";
import { AppError } from "../utils/error";
import { HTTP_STATUS_CODE } from "../utils/http-status-code";

const isSupportedImage = (file: Express.Multer.File) => {
  const bytes = file.buffer;
  const png =
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg =
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;

  return (file.mimetype === "image/png" && png) || (file.mimetype === "image/jpeg" && jpeg);
};

export const uploadImage = async (file: Express.Multer.File) => {
  if (!isSupportedImage(file))
    throw new AppError("Invalid image file", HTTP_STATUS_CODE.BAD_REQUEST);

  return new Promise<{ url: string; publicId: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "uploads", resource_type: "image", allowed_formats: ["jpg", "jpeg", "png"] },
      (error, result) => {
        if (error || !result?.secure_url || !result.public_id) {
          reject(new AppError("Unable to upload image", HTTP_STATUS_CODE.SERVICE_UNAVAILABLE));
          return;
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.on("error", () =>
      reject(new AppError("Unable to upload image", HTTP_STATUS_CODE.SERVICE_UNAVAILABLE)),
    );
    stream.end(file.buffer);
  });
};

export const deleteImage = (publicId: string) => cloudinary.uploader.destroy(publicId);
