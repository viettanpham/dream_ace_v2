import { handleApi, type Env } from '../../server/app';

/** Cloudflare Pages runs this for every /api/* request. */
export const onRequest = (context: { request: Request; env: Env }): Promise<Response> =>
  handleApi(context.request, context.env);
