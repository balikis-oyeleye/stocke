import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import { cloudinary } from "../configs/cloudinary";
import { AppError } from "../utils/error";
import { HTTP_STATUS_CODE } from "../utils/http-status-code";

const storage = new CloudinaryStorage({
  cloudinary,
  params: () => ({
    folder: "uploads",
    allowed_formats: ["jpg", "jpeg", "png"],
  }),
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    if (!["image/jpeg", "image/png"].includes(file.mimetype)) {
      return callback(
        new AppError("Only JPEG and PNG images are allowed", HTTP_STATUS_CODE.BAD_REQUEST),
      );
    }
    callback(null, true);
  },
});

export { upload };
