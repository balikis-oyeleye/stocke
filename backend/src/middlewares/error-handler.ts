import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { HTTP_STATUS_CODE } from "../utils/http-status-code";
import { responseHandler } from "../helpers/response-handler";
import { AppError, EmailDeliveryError } from "../utils/error";
import {
  BODY_PARSER_ERRORS,
  type BodyParserErrorType,
} from "../constants/body-parser-errors";

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  if (res.headersSent) {
    return _next(err);
  }

  if (err instanceof multer.MulterError) {
    return responseHandler(
      res,
      false,
      HTTP_STATUS_CODE.BAD_REQUEST,
      err.code === "LIMIT_FILE_SIZE" ? "Image must be 5 MB or smaller" : err.message,
    );
  }

  // Handle body-parser errors
  if (
    "type" in err &&
    typeof err.type === "string" &&
    Object.hasOwn(BODY_PARSER_ERRORS, err.type)
  ) {
    const { statusCode, message } =
      BODY_PARSER_ERRORS[err.type as BodyParserErrorType];

    if (statusCode >= 500) {
      console.error({
        type: err.type,
        statusCode,
      });
    }

    return responseHandler(res, false, statusCode, message);
  }

  // Handle duplicate database records
  if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
    return responseHandler(
      res,
      false,
      HTTP_STATUS_CODE.CONFLICT,
      "A record with this value already exists.",
    );
  }

  if (err instanceof EmailDeliveryError) {
    return responseHandler(
      res,
      false,
      HTTP_STATUS_CODE.SERVICE_UNAVAILABLE,
      "Unable to send email at the moment. Please try again later.",
    );
  }

  // Handle application errors
  if (err instanceof AppError) {
    return responseHandler(res, false, err.statusCode, err.message);
  }

  // Log unexpected errors without exposing request data
  console.error({
    name: err.name,
    message: err.message,
    stack: err.stack,
  });

  return responseHandler(
    res,
    false,
    HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR,
    "Internal Server Error",
  );
};
