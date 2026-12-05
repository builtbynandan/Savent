import {
  budgetIdParamsSchema,
  budgetInputSchema,
  dashboardQuerySchema,
} from '@savent/contracts';
import { Router } from 'express';

import { authenticatedUser } from '../../middleware/authentication.js';

import {
  createBudget,
  deleteBudget,
  getDashboard,
  updateBudget,
} from './dashboard.service.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', async (request, response) => {
  const query = dashboardQuerySchema.parse(request.query);
  response
    .status(200)
    .json(await getDashboard(authenticatedUser(response).id, query));
});

dashboardRouter.post('/budgets', async (request, response) => {
  const input = budgetInputSchema.parse(request.body);
  response
    .status(201)
    .json(await createBudget(authenticatedUser(response).id, input));
});

dashboardRouter.put('/budgets/:id', async (request, response) => {
  const { id } = budgetIdParamsSchema.parse(request.params);
  const input = budgetInputSchema.parse(request.body);
  response
    .status(200)
    .json(await updateBudget(authenticatedUser(response).id, id, input));
});

dashboardRouter.delete('/budgets/:id', async (request, response) => {
  const { id } = budgetIdParamsSchema.parse(request.params);
  response
    .status(200)
    .json(await deleteBudget(authenticatedUser(response).id, id));
});
