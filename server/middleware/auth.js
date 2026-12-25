import { createRemoteJWKSet, jwtVerify } from 'jose';

const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
const authBaseUrl = process.env.NEON_AUTH_BASE_URL;

if (!jwksUrl || !authBaseUrl) {
    throw new Error('Neon Auth URL configuration is missing.');
}

const JWKS = createRemoteJWKSet(new URL(jwksUrl));
const authOrigin = new URL(authBaseUrl).origin;

export async function requireAuth(req, res, next) {
    try {
        const authorization = req.headers.authorization;

        if (!authorization?.startsWith('Bearer ')) {
            return res.status(401).json({
                error: 'Authentication required.'
            });
        }

        const token = authorization.slice(7);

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
        console.error('Authentication error:', error.message);

        return res.status(401).json({
            error: 'Invalid or expired authentication token.'
        });
    }
}
