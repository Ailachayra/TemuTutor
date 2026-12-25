import express from 'express';
import helmet from 'helmet';
import { pool } from '../server/db.js';
import healthRouter from '../server/routes/health.js';
import { requireAuth } from '../server/middleware/auth.js';
import profileRouter from '../server/routes/profile.js';
import tutorPostsRouter from '../server/routes/tutor-posts.js';
import menteePostsRouter from '../server/routes/mentee-posts.js';

const app = express();

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '1mb' }));

app.get('/api', (_req, res) => {
    res.json({
        name: 'TemuTutor API',
        status: 'running'
    });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({
        message: 'Authentication successful.',
        user: req.user
    });
});

app.use('/api/health', healthRouter);
app.use('/api/profile', profileRouter);
app.use('/api/tutor-posts', tutorPostsRouter);
app.use('/api/mentee-posts', menteePostsRouter);

app.use('/api', (_req, res) => {
    res.status(404).json({
        error: 'API endpoint not found'
    });
});

app.use((error, _req, res, _next) => {
    console.error('Unhandled server error:', error.message);
    res.status(500).json({
        error: 'Internal server error'
    });
});

export default app;
