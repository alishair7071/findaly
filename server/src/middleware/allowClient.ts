import type { RequestHandler } from 'express';
import { env } from '../config/env.js';

/** The web app and the API have different addresses online. Browsers let only our own web app call the API. */
export const allowClient: RequestHandler = (req, res, next) => {
  res.vary('Origin');
  if (!req.headers.origin || !env.clientUrls.includes(req.headers.origin)) return next();
  res.set('Access-Control-Allow-Origin', req.headers.origin);
  if (req.method !== 'OPTIONS') return next();
  res.set({
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
  });
  res.sendStatus(204);
};
