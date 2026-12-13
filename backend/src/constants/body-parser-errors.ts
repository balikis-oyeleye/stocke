import { HTTP_STATUS_CODE } from "../utils/http-status-code";

export const BODY_PARSER_ERRORS = {
  "entity.parse.failed": {
    statusCode: HTTP_STATUS_CODE.BAD_REQUEST,
    message: "Invalid JSON payload. Please check your request body.",
  },

  "entity.too.large": {
    statusCode: HTTP_STATUS_CODE.PAYLOAD_TOO_LARGE,
    message: "Request body exceeds the maximum allowed size.",
  },

  "encoding.unsupported": {
    statusCode: HTTP_STATUS_CODE.UNSUPPORTED_MEDIA_TYPE,
    message: "Unsupported content encoding.",
  },

  "charset.unsupported": {
    statusCode: HTTP_STATUS_CODE.UNSUPPORTED_MEDIA_TYPE,
    message: "Unsupported character encoding.",
  },

  "request.aborted": {
    statusCode: HTTP_STATUS_CODE.BAD_REQUEST,
    message: "The request was aborted before completion.",
  },

  "request.size.invalid": {
    statusCode: HTTP_STATUS_CODE.BAD_REQUEST,
    message: "Request body size does not match the declared content length.",
  },

  "entity.verify.failed": {
    statusCode: HTTP_STATUS_CODE.FORBIDDEN,
    message: "Request body verification failed.",
  },

  "parameters.too.many": {
    statusCode: HTTP_STATUS_CODE.PAYLOAD_TOO_LARGE,
    message: "Request contains too many parameters.",
  },

  "stream.encoding.set": {
    statusCode: HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR,
    message: "Internal server error.",
  },

  "stream.not.readable": {
    statusCode: HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR,
    message: "Internal server error.",
  },
} as const;

export type BodyParserErrorType = keyof typeof BODY_PARSER_ERRORS;
