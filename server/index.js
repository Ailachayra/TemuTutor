
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { pool } from './db.js';
import healthRouter from './routes/health.js';
import { requireAuth } from './middleware/auth.js';
import profileRouter from './routes/profile.js';
import tutorPostsRouter from './routes/tutor-posts.js';
import menteePostsRouter from './routes/mentee-posts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const app = express();
const port = Number(process.env.PORT || 3000);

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

// Authentication test
app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({
        message: 'Authentication successful.',
        user: req.user
    });
});

// API routes
app.get('/api', (_req, res) => {
    res.json({
        name: 'TemuTutor API',
        status: 'running'
    });
});

app.use('/api/health', healthRouter);
app.use('/api/profile', profileRouter);
app.use('/api/tutor-posts', tutorPostsRouter);
app.use('/api/mentee-posts', menteePostsRouter);

// Serve frontend
app.use(express.static(path.join(projectRoot, 'dist'), {
    dotfiles: 'ignore',
    index: 'index.html'
}));

// API 404 handler
app.use('/api', (_req, res) => {
    res.status(404).json({
        error: 'API endpoint not found'
    });
});

// Global error handler
app.use((error, _req, res, _next) => {
    console.error('Unhandled server error:', error.message);

    res.status(500).json({
        error: 'Internal server error'
    });
});

const server = app.listen(port, () => {
    console.log(`TemuTutor running at http://localhost:${port}`);
});

async function shutdown(signal) {
    console.log(`${signal} received. Shutting down TemuTutor...`);

    server.close(async () => {
        await pool.end();
        process.exit(0);
    });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

