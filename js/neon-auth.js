import { createAuthClient } from '@neon/auth';

export const authClient = createAuthClient(
    import.meta.env.VITE_NEON_AUTH_URL
);

export async function getAuthToken() {
    const { data, error } = await authClient.getSession();

    if (error) throw error;

    const token = data?.session?.token;

    if (!token) {
        throw new Error('No authentication token found. Please log in again.');
    }

    return token;
}