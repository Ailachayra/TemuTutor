import { Router } from 'express';
import { query } from '../db.js';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const result = await query('SELECT current_database() AS database, NOW() AS server_time');
    res.json({
      status: 'ok',
      service: 'TemuTutor API',
      database: 'connected',
      databaseName: result.rows[0].database,
      serverTime: result.rows[0].server_time,
    });
  } catch (error) {
    console.error('Health check database error:', error.message);
    res.status(503).json({
      status: 'error',
      service: 'TemuTutor API',
      database: 'unavailable',
    });
  }
});

export default router;
