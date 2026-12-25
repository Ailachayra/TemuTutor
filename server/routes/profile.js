import express from 'express';
import { getPool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Get or create current user's profile
router.get('/me', requireAuth, async (req, res) => {
    try {
        const authUserId = req.user.id;

        // Check existing profile
        let result = await getPool().query(
            `SELECT id, full_name, username, avatar_url, bio, coin_balance
             FROM profiles
             WHERE auth_user_id = $1`,
            [authUserId]
        );

        if (result.rows.length > 0) {
            return res.json({ profile: result.rows[0] });
        }

        return res.status(404).json({
            error: 'Profile not found. Please create your profile.'
        });

    } catch (error) {
        console.error('Get profile error:', error.code || error.name);

        return res.status(500).json({
            error: 'Unable to retrieve profile.'
        });
    }
});

// Create current user's profile
router.post('/me', requireAuth, async (req, res) => {
    try {
        const authUserId = req.user.id;

        const fullName = String(
            req.body.fullName || req.user.name || ''
        ).trim();

        const requestedUsername = String(
            req.body.username || ''
        ).trim().toLowerCase();

        if (!fullName) {
            return res.status(400).json({
                error: 'Full name is required.'
            });
        }

        const baseUsername = requestedUsername
            .replace(/[^a-z0-9_]/g, '')
            .slice(0, 30);

        const username = baseUsername
            ? `${baseUsername}_${authUserId.slice(0, 8)}`
            : `user_${authUserId.slice(0, 8)}`;

        const result = await getPool().query(
            `INSERT INTO profiles (
                id,
                auth_user_id,
                full_name,
                username,
                coin_balance,
                created_at
            )
            VALUES (
                gen_random_uuid(),
                $1,
                $2,
                $3,
                0,
                NOW()
            )
            ON CONFLICT (auth_user_id)
            DO NOTHING
            RETURNING id, full_name, username, avatar_url, bio, coin_balance`,
            [authUserId, fullName, username]
        );

        if (result.rows.length > 0) {
            return res.status(201).json({
                message: 'Profile created successfully.',
                profile: result.rows[0]
            });
        }

        // Profile may have been created by another request.
        const existing = await getPool().query(
            `SELECT id, full_name, username, avatar_url, bio, coin_balance
             FROM profiles
             WHERE auth_user_id = $1`,
            [authUserId]
        );

        return res.json({ profile: existing.rows[0] });

    } catch (error) {
        console.error('Create profile error:', error.code || error.name);

        return res.status(500).json({
            error: 'Unable to create profile.'
        });
    }
});

// Get current user's coin transaction history
router.get('/transactions', requireAuth, async (req, res) => {
    try {
        // Find TemuTutor profile using Better Auth ID
        const profileResult = await getPool().query(
            `SELECT id
             FROM profiles
             WHERE auth_user_id = $1`,
            [req.user.id]
        );

        if (profileResult.rows.length === 0) {
            return res.status(404).json({
                error: 'Profile not found.'
            });
        }

        const profileId = profileResult.rows[0].id;

        // Get latest 20 transactions
        const result = await getPool().query(
            `SELECT
                amount,
                transaction_type,
                description,
                balance_after,
                created_at
             FROM coin_transactions
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT 20`,
            [profileId]
        );

        return res.json({
            transactions: result.rows
        });

    } catch (error) {
        console.error('Transaction history error:', error.code || error.name);

        return res.status(500).json({
            error: 'Unable to retrieve transaction history.'
        });
    }
});


export default router;
