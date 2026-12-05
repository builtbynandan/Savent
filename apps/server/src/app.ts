import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { RequestHandler } from 'express';

import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { requireAuthentication } from './middleware/authentication.js';
import { requestObservability } from './middleware/request-observability.js';
import { accountRouter } from './modules/accounts/account.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { categoryRouter } from './modules/categories/category.routes.js';
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { monitoringRouter } from './modules/monitoring/monitoring.routes.js';
import { transactionRouter } from './modules/transactions/transaction.routes.js';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet());
app.use(requestObservability);
app.use('/api', (_request, response, next) => {
  response.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);

app.use(express.json({ limit: '1mb' }));

function mountApi(path: string, ...handlers: RequestHandler[]) {
  app.use(
    path,
    (_request, response, next) => {
      response.locals.routeBase = path;
      next();
    },
    ...handlers,
  );
}

mountApi('/api', monitoringRouter);
mountApi('/api/auth', authRouter);
mountApi('/api/accounts', requireAuthentication, accountRouter);
mountApi('/api/categories', requireAuthentication, categoryRouter);
mountApi('/api/dashboard', requireAuthentication, dashboardRouter);
mountApi('/api/transactions', requireAuthentication, transactionRouter);

app.use(notFoundHandler);
app.use(errorHandler);
