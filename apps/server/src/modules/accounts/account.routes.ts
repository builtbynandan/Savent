import {
  accountArchiveSchema,
  accountIdParamsSchema,
  accountQuerySchema,
  createAccountSchema,
  updateAccountSchema,
} from '@savent/contracts';
import { Router } from 'express';

import { authenticatedUser } from '../../middleware/authentication.js';

import {
  createAccount,
  listAccounts,
  setAccountArchived,
  updateAccount,
} from './account.service.js';

export const accountRouter = Router();

accountRouter.get('/', async (request, response) => {
  const query = accountQuerySchema.parse(request.query);
  response
    .status(200)
    .json(
      await listAccounts(authenticatedUser(response).id, query.includeArchived),
    );
});

accountRouter.post('/', async (request, response) => {
  const input = createAccountSchema.parse(request.body);
  response
    .status(201)
    .json(await createAccount(authenticatedUser(response).id, input));
});

accountRouter.put('/:id', async (request, response) => {
  const { id } = accountIdParamsSchema.parse(request.params);
  const input = updateAccountSchema.parse(request.body);
  response
    .status(200)
    .json(await updateAccount(authenticatedUser(response).id, id, input));
});

accountRouter.patch('/:id/archive', async (request, response) => {
  const { id } = accountIdParamsSchema.parse(request.params);
  const { isArchived } = accountArchiveSchema.parse(request.body);
  response
    .status(200)
    .json(
      await setAccountArchived(authenticatedUser(response).id, id, isArchived),
    );
});
