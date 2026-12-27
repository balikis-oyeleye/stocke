import type { Request } from "express";
import type { z } from "zod";

export type ValidatedRequest<T extends z.ZodType> = Request<{}, {}, z.infer<T>>;

export type ValidatedRequestWithParams<
  TParams extends Record<string, string>,
  TBody extends z.ZodType,
> = Request<TParams, {}, z.infer<TBody>>;

export type ValidatedQueryRequest<T extends z.ZodType> = Request<
  {},
  {},
  {},
  z.infer<T>
>;
