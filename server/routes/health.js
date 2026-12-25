import { Router } from 'express';
import { getPool } from '../db.js';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const result = await getPool().query('SELECT NOW() AS server_time');
    res.json({
      status: 'ok',
      service: 'TemuTutor API',
      database: 'connected',
      serverTime: result.rows[0].server_time,
    });
  } catch (error) {
    console.error('Health check database error:', error.code || error.name);
    res.status(503).json({
      status: 'error',
      service: 'TemuTutor API',
      database: 'unavailable',
    });
  }
});

export default router;
