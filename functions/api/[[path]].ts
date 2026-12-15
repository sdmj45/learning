import { handle, type Env } from '../../src/server/api';

/** Toutes les routes /api/* : voir src/server/api.ts. */
export const onRequest = (context: { request: Request; env: Env }) => handle(context.request, context.env);
