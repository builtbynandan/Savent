import { randomUUID } from 'node:crypto';

import type { Request, RequestHandler } from 'express';

import { logger } from '../lib/logger.js';
import { observeRequest } from '../lib/metrics.js';

declare module 'express-serve-static-core' {
  interface Locals {
    requestId?: string;
    routeBase?: string;
  }
}

function routeLabel(request: Request, base: string) {
  // Express route definitions are finite; raw URLs and IDs are not.
  const path: unknown = request.route?.path;
  if (typeof path === 'string') {
    return `${base}${path === '/' && base ? '' : path}`;
  }
  if (Array.isArray(path)) {
    const actualPath = request.originalUrl
      .split('?')[0]
      ?.toLowerCase()
      .replace(/\/$/, '');
    const matched =
      path.find((entry) => `${base}${entry}` === actualPath) ?? path[0];
    if (typeof matched === 'string') return `${base}${matched}`;
  }
  return '/unmatched';
}

export const requestObservability: RequestHandler = (
  request,
  response,
  next,
) => {
  const incomingRequestId = request.header('x-request-id');
  const requestId =
    incomingRequestId && incomingRequestId.length <= 128
      ? incomingRequestId
      : randomUUID();
  const startedAt = process.hrtime.bigint();

  response.locals.requestId = requestId;
  response.setHeader('x-request-id', requestId);
  response.once('finish', () => {
    const durationMilliseconds =
      Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const requestPath = routeLabel(request, response.locals.routeBase ?? '');
    observeRequest(
      request.method,
      requestPath,
      response.statusCode,
      durationMilliseconds / 1000,
    );
    logger.info('request_completed', {
      requestId,
      method: request.method,
      path: requestPath,
      status: response.statusCode,
      durationMilliseconds: Math.round(durationMilliseconds * 100) / 100,
    });
  });
  next();
};
