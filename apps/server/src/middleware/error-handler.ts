import { apiErrorSchema } from '@savent/contracts';
import { ZodError } from 'zod';

import type { ErrorRequestHandler, RequestHandler } from 'express';

import { AppError } from '../errors/app-error.js';
import { Prisma } from '../generated/prisma/client.js';
import { logger } from '../lib/logger.js';

const databaseUnavailableCodes = new Set([
  'P1000',
  'P1001',
  'P1002',
  'P1008',
  'P1010',
  'P1011',
  'P1017',
  'P2024',
  'P2037',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  '57P01',
  '57P02',
  '57P03',
  '53300',
]);

function isUnavailable(error: unknown) {
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return databaseUnavailableCodes.has(error.errorCode ?? '');
  }
  if (!(error instanceof Error)) return false;
  const code = 'code' in error ? error.code : undefined;
  return (
    (typeof code === 'string' && databaseUnavailableCodes.has(code)) ||
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      code === 'P2010' &&
      typeof error.meta?.code === 'string' &&
      databaseUnavailableCodes.has(error.meta.code)) ||
    /^(?:timeout exceeded when trying to connect|Connection terminated(?: unexpectedly| due to connection timeout)?)$/.test(
      error.message,
    )
  );
}

export const notFoundHandler: RequestHandler = (request, response) => {
  const body = apiErrorSchema.parse({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${request.method} ${request.path} was not found`,
    },
  });

  response.status(404).json(body);
};

export const errorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    const body = apiErrorSchema.parse({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });

    response.status(error.statusCode).json(body);
    return;
  }

  if (error instanceof ZodError) {
    const body = apiErrorSchema.parse({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The request did not pass validation',
        details: error.issues,
      },
    });

    response.status(400).json(body);
    return;
  }

  if (error instanceof Error && 'type' in error) {
    if (error.type === 'entity.parse.failed') {
      response.status(400).json(
        apiErrorSchema.parse({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'The request body must be valid JSON',
          },
        }),
      );
      return;
    }
    if (error.type === 'entity.too.large') {
      response.status(413).json(
        apiErrorSchema.parse({
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: 'The request body exceeds the size limit',
          },
        }),
      );
      return;
    }
  }

  if (isUnavailable(error)) {
    logger.warn('database_unavailable', {
      requestId: response.locals.requestId,
    });
    response.status(503).json(
      apiErrorSchema.parse({
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message:
            'The database is temporarily unavailable. Please try again shortly.',
        },
      }),
    );
    return;
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    const body = apiErrorSchema.parse({
      error: {
        code: 'RESOURCE_ALREADY_EXISTS',
        message: 'A record with these details already exists',
      },
    });

    response.status(409).json(body);
    return;
  }

  logger.error('unhandled_request_error', {
    requestId: response.locals.requestId,
    errorName: error instanceof Error ? error.name : 'UnknownError',
  });

  const body = apiErrorSchema.parse({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  });

  response.status(500).json(body);
};
