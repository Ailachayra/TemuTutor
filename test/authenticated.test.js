import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { getPool, closePool } from '../server/db.js';
import app from '../api/index.js';

test('Authenticated routes with simulated Neon signing keys and SQL', async t => {
    const origin = 'https://example.invalid';
    process.env.NEON_AUTH_BASE_URL = origin + '/auth';
    delete process.env.NEON_AUTH_JWKS_URL;
    process.env.DATABASE_URL = 'postgres://localhost:1/test';
    const { privateKey, publicKey } = await generateKeyPair('ES256');
    const jwk = await exportJWK(publicKey);
    const token = await new SignJWT({ sub: 'test-user' })
        .setProtectedHeader({ alg: 'ES256' })
        .setAudience(origin).setIssuer(origin).setExpirationTime('5m').sign(privateKey);
    const request = globalThis.fetch;
    t.mock.method(globalThis, 'fetch', async url => {
        assert.equal(String(url), origin + '/auth/.well-known/jwks.json');
        return Response.json({ keys: [jwk] });
    });
    const statements = [];
    const query = async sql => {
        statements.push(sql.trim());
        return { rows: [{ id: 1, coin_balance: 10000 }], rowCount: 1 };
    };
    t.mock.method(getPool(), 'query', query);
    t.mock.method(getPool(), 'connect', async () => ({ query, release() {} }));
    t.after(closePool);
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    async function check(path, body) {
        const response = await request('http://127.0.0.1:' + server.address().port + '/api/' + path, {
            headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
            method: body ? 'POST' : 'GET',
            body: JSON.stringify(body)
        });
        assert.equal(response.status, body ? 201 : 200, path);
        return response.json();
    }
    assert.equal((await check('auth/me')).user.id, 'test-user');
    await check('profile/me');
    await check('profile/transactions');
    for (const path of ['tutor-posts', 'mentee-posts']) {
        await check(path);
        await check(path + '/1');
        await check(path, {
            title: 'Test', description: 'Test', price: 5, budget: 5, meetingMode: 'Online',
            quota: 1, requiredSessions: 1, schedule: 'Monday', targetAudience: 'public'
        });
        assert.equal(statements.at(-1), 'COMMIT');
    }
});
