import type { AuthUser } from '@savent/contracts';
import type { RequestHandler, Response } from 'express';

import { AppError } from '../errors/app-error.js';
import {
  getSessionUser,
  sessionCookieName,
} from '../modules/auth/auth.service.js';

declare module 'express-serve-static-core' {
  interface Locals {
    user?: AuthUser;
  }
}

function authenticationRequired() {
  return new AppError('Sign in to continue', 401, 'AUTHENTICATION_REQUIRED');
}

export function authenticatedUser(response: Response): AuthUser {
  const user = response.locals.user;
  if (!user) throw authenticationRequired();
  return user;
}

export function readSessionToken(cookieHeader: string | undefined) {
  const cookie = cookieHeader
    ?.split(';')
    .map((value) => value.trim().split('='))
    .find(([name]) => name === sessionCookieName);
  return cookie?.slice(1).join('=') || undefined;
}

export const requireAuthentication: RequestHandler = async (
  request,
  response,
  next,
) => {
  const token = readSessionToken(request.headers.cookie);
  const user = token ? await getSessionUser(token) : null;

  if (!user) {
    next(authenticationRequired());
    return;
  }

  response.locals.user = user;
  next();
};
