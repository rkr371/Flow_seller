import express from 'express';
import { apiRouter } from './routes.ts';

export const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Security headers & basic CORS for safety
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  next();
});

// Mount REST API endpoints
app.use('/api', apiRouter);

export default app;
