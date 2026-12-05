import {
  apiErrorSchema,
  databaseHealthResponseSchema,
  healthResponseSchema,
} from '@savent/contracts';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

afterAll(async () => {
  await prisma.$disconnect();
});

describe('health endpoints', () => {
  it('reports that the API is running', async () => {
    const response = await request(app).get('/api/health/live').expect(200);

    expect(healthResponseSchema.parse(response.body)).toMatchObject({
      status: 'ok',
      service: 'savent-api',
    });
    expect(response.headers['x-request-id']).toBeTruthy();
  });

  it('reports that PostgreSQL is connected', async () => {
    const response = await request(app).get('/api/health/ready').expect(200);

    expect(databaseHealthResponseSchema.parse(response.body)).toMatchObject({
      status: 'ok',
      database: 'connected',
    });
  });

  it('exports Prometheus-compatible request metrics', async () => {
    const response = await request(app).get('/api/metrics').expect(200);

    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.text).toContain('savent_http_requests_total');
    expect(response.text).toContain('savent_process_uptime_seconds');
  });

  it('uses route templates and excludes raw path and query values from metrics', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/auth/login')
      .send({ email: 'demo@savent.app', password: 'Demo1234!' })
      .expect(200);
    try {
      await agent
        .get('/api/transactions/arbitrary-path-value?search=private-query')
        .expect(400);
      await request(app)
        .get('/api/transactions/unauthenticated-path-value')
        .expect(401);
      const response = await request(app).get('/api/metrics').expect(200);
      expect(response.text).toContain(
        'path="/api/transactions/:id",status="400"',
      );
      expect(response.text).toContain('path="/unmatched",status="401"');
      expect(response.text).not.toMatch(
        /arbitrary-path-value|unauthenticated-path-value|private-query/,
      );
    } finally {
      await agent.post('/api/auth/logout').expect(200);
    }
  });

  it('propagates a safe upstream request identifier', async () => {
    const response = await request(app)
      .get('/api/health/live')
      .set('x-request-id', 'deployment-smoke-test')
      .expect(200);

    expect(response.headers['x-request-id']).toBe('deployment-smoke-test');
  });
});

describe('error responses', () => {
  it('returns a safe 400 response for malformed JSON', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .type('json')
      .send('{"password":"private-body-value"')
      .expect(400);
    expect(apiErrorSchema.parse(response.body).error.code).toBe(
      'VALIDATION_ERROR',
    );
    expect(response.text).not.toContain('private-body-value');
  });

  it('returns 413 when a JSON body exceeds the configured limit', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ unused: 'x'.repeat(1024 * 1024) })
      .expect(413);
    expect(apiErrorSchema.parse(response.body).error.code).toBe(
      'PAYLOAD_TOO_LARGE',
    );
  });

  it('returns a structured error for unknown routes', async () => {
    const response = await request(app).get('/api/does-not-exist').expect(404);

    expect(apiErrorSchema.parse(response.body)).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route GET /api/does-not-exist was not found',
      },
    });
  });
});
