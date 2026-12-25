import express from 'express';
import helmet from 'helmet';
import healthRouter from './routes/health.js';
import { requireAuth } from './middleware/auth.js';
import profileRouter from './routes/profile.js';
import tutorPostsRouter from './routes/tutor-posts.js';
import menteePostsRouter from './routes/mentee-posts.js';

const app = express();

// CORS
app.use((req, res, next) => {
    const allowedOrigins = [
        'http://localhost:5174',
        'http://localhost:5173'
    ];

    const origin = req.headers.origin;

    if (allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader(
            'Access-Control-Allow-Headers',
            'Content-Type, Authorization'
        );
        res.setHeader(
            'Access-Control-Allow-Methods',
            'GET, POST, PUT, PATCH, DELETE, OPTIONS'
        );
    }

    if (req.method === 'OPTIONS') {
        return res.sendStatus(204);
    }

    next();
});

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
    console.error('Unhandled server error:', error.name);
    res.status(500).json({
        error: 'Internal server error'
    });
});

export default app;
