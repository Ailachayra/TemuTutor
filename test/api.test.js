import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

test('Vercel API starts without environment and protects all routes', async t => {
    for (const key of ['DATABASE_URL', 'NEON_AUTH_BASE_URL', 'NEON_AUTH_JWKS_URL', 'VITE_NEON_AUTH_URL']) {
        delete process.env[key];
    }
    const { default: app } = await import('../api/index.js');
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port + '/api';
    async function check(path, status, method = 'GET', headers = {}) {
        const response = await fetch(base + path, { method, headers });
        assert.equal(response.status, status, method + ' ' + path);
        return response.json();
    }
    await check('', 200);
    assert.equal((await check('/health', 503)).database, 'unavailable');
    await check('/missing', 404);
    await check('/auth/me', 401);
    await check('/auth/me', 503, 'GET', { Authorization: 'Bearer invalid' });
    process.env.VITE_NEON_AUTH_URL = 'https://example.invalid/auth';
    await check('/auth/me', 401, 'GET', { Authorization: 'Bearer invalid' });
    await check('/profile/me', 401);
    await check('/profile/me', 401, 'POST');
    await check('/profile/transactions', 401);
    for (const path of ['/tutor-posts', '/mentee-posts']) {
        await check(path, 401);
        await check(path, 401, 'POST');
        await check(path + '/1', 401);
        await check(path + '/1', 401, 'PATCH');
    }
});
