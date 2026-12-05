import {
  categoryArchiveSchema,
  categoryIdParamsSchema,
  categoryQuerySchema,
  createCategorySchema,
  updateCategorySchema,
} from '@savent/contracts';
import { Router } from 'express';

import { authenticatedUser } from '../../middleware/authentication.js';

import {
  createCategory,
  listCategories,
  setCategoryArchived,
  updateCategory,
} from './category.service.js';

export const categoryRouter = Router();

categoryRouter.get('/', async (request, response) => {
  const query = categoryQuerySchema.parse(request.query);
  response
    .status(200)
    .json(
      await listCategories(
        authenticatedUser(response).id,
        query.includeArchived,
      ),
    );
});

categoryRouter.post('/', async (request, response) => {
  const input = createCategorySchema.parse(request.body);
  response
    .status(201)
    .json(await createCategory(authenticatedUser(response).id, input));
});

categoryRouter.put('/:id', async (request, response) => {
  const { id } = categoryIdParamsSchema.parse(request.params);
  const input = updateCategorySchema.parse(request.body);
  response
    .status(200)
    .json(await updateCategory(authenticatedUser(response).id, id, input));
});

categoryRouter.patch('/:id/archive', async (request, response) => {
  const { id } = categoryIdParamsSchema.parse(request.params);
  const { isArchived } = categoryArchiveSchema.parse(request.body);
  response
    .status(200)
    .json(
      await setCategoryArchived(authenticatedUser(response).id, id, isArchived),
    );
});
