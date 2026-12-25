import { createRemoteJWKSet, jwtVerify } from 'jose';

let verifier;

function getVerifier() {
    if (verifier) return verifier;
    const base = new URL(process.env.NEON_AUTH_BASE_URL?.trim() || process.env.VITE_NEON_AUTH_URL?.trim());
    const jwks = new URL(process.env.NEON_AUTH_JWKS_URL?.trim() ||
        base.href.replace(/\/+$/, '') + '/.well-known/jwks.json');
    if (base.protocol !== 'https:' || jwks.protocol !== 'https:') {
        throw new Error('HTTPS required for Neon Auth');
    }
    verifier = { JWKS: createRemoteJWKSet(jwks), authOrigin: base.origin };
    return verifier;
}

export async function requireAuth(req, res, next) {
    try {
        const authorization = req.headers.authorization;

        if (!authorization?.startsWith('Bearer ')) {
            return res.status(401).json({
                error: 'Authentication required.'
            });
        }

        const token = authorization.slice(7);

        let config;
        try {
            config = getVerifier();
        } catch {
            return res.status(503).json({ error: 'Authentication configuration unavailable.' });
        }
        const { JWKS, authOrigin } = config;
        const { payload } = await jwtVerify(token, JWKS, {
            issuer: authOrigin,
            audience: authOrigin
        });

        if (!payload.sub) {
            return res.status(401).json({
                error: 'Invalid authentication token.'
            });
        }

        req.user = {
            id: payload.sub,
            email: payload.email || null,
            name: payload.name || null
        };

        next();

    } catch (error) {
        console.error('Authentication error:', error.code || error.name);

        return res.status(401).json({
            error: 'Invalid or expired authentication token.'
        });
    }
}
