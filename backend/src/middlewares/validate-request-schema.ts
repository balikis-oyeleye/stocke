import { type ZodType, z } from "zod";
import type { Request, Response, NextFunction } from "express";
import { responseHandler } from "../helpers/response-handler";
import { HTTP_STATUS_CODE } from "../utils/http-status-code";

export const validateRequestSchema = (schema: ZodType) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const rawData = schema.safeParse(req.body);

    if (!rawData.success) {
      return responseHandler(
        res,
        false,
        HTTP_STATUS_CODE.BAD_REQUEST,
        "Validation failed. Please check your input and try again.",
        { errors: z.flattenError(rawData.error) },
      );
    }

    req.body = rawData.data;

    next();
  };
};

export const validateQuerySchema = (schema: ZodType) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const rawData = schema.safeParse(req.query);

    if (!rawData.success) {
      return responseHandler(
        res,
        false,
        HTTP_STATUS_CODE.BAD_REQUEST,
        "Validation failed. Please check your query params and try again.",
        { errors: z.flattenError(rawData.error) },
      );
    }

    // Express 5 exposes query through a getter, so assignment cannot replace it.
    Object.defineProperty(req, "query", {
      value: rawData.data,
      configurable: true,
      enumerable: true,
    });

    next();
  };
};

export const validateParamsSchema = (schema: ZodType) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const rawData = schema.safeParse(req.params);

    if (!rawData.success) {
      return responseHandler(
        res,
        false,
        HTTP_STATUS_CODE.BAD_REQUEST,
        "Validation failed. Please check your route params and try again.",
        { errors: z.flattenError(rawData.error) },
      );
    }

    next();
  };
};
