
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import app from './app.js';
import { closePool } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const port = Number(process.env.PORT || 3000);

// Serve frontend
app.use(express.static(path.join(projectRoot, 'dist'), {
    dotfiles: 'ignore',
    index: 'index.html'
}));

const server = app.listen(port, () => {
    console.log(`TemuTutor running at http://localhost:${port}`);
});

async function shutdown(signal) {
    console.log(`${signal} received. Shutting down TemuTutor...`);

    server.close(async () => {
        await closePool();
        process.exit(0);
    });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

