
import express from 'express';
import { getPool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const POSTING_FEE = 2000;

// =====================================
// GET PUBLISHED TUTOR POSTS
// =====================================

router.get('/', requireAuth, async (req, res) => {
    try {
        const result = await getPool().query(
            `SELECT
                t.id,
                t.user_id,
                t.title,
                t.description,
                t.price,
                t.meeting_mode,
                t.quota,
                t.schedule,
                t.availability_status,
                t.target_audience,
                t.target_university,
                t.target_department,
                t.created_at,
                p.full_name AS tutor_name,
                p.username AS tutor_username,
                p.auth_user_id AS auth_user_id
             FROM tutor_posts t
             JOIN profiles p ON p.id = t.user_id
             WHERE t.status = 'published'
             ORDER BY t.created_at DESC`
        );

        return res.json({
            tutors: result.rows
        });

    } catch (error) {
        console.error('Get tutor posts error:', error.code || error.name);

        return res.status(500).json({
            error: 'Unable to retrieve tutor posts.'
        });
    }
});

// =====================================
// CREATE TUTOR POST
// =====================================

router.post('/', requireAuth, async (req, res) => {
    const {
        title,
        description,
        price,
        meetingMode,
        quota,
        schedule,
        targetAudience,
        targetUniversity,
        targetDepartment
    } = req.body;

    // Validate required fields
    if (
        typeof title !== 'string' ||
        !title.trim() ||
        typeof description !== 'string' ||
        !description.trim() ||
        typeof schedule !== 'string' ||
        !schedule.trim() ||
        !meetingMode ||
        !targetAudience
    ) {
        return res.status(400).json({
            error: 'Please complete all required fields.'
        });
    }

    // Validate meeting mode and audience
    const validMeetingModes = ['Online', 'Offline', 'Both'];
    const validAudiences = ['students', 'public', 'specific'];

    if (!validMeetingModes.includes(meetingMode)) {
        return res.status(400).json({
            error: 'Invalid meeting mode.'
        });
    }

    if (!validAudiences.includes(targetAudience)) {
        return res.status(400).json({
            error: 'Invalid target audience.'
        });
    }

    // Validate price and quota
    const parsedPrice = Number(price);
    const parsedQuota = Number(quota);

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({
            error: 'Please enter a valid tutoring price.'
        });
    }

    if (!Number.isInteger(parsedQuota) || parsedQuota < 1) {
        return res.status(400).json({
            error: 'Quota must be at least 1.'
        });
    }

    if (
        targetAudience === 'specific' &&
        (typeof targetUniversity !== 'string' || !targetUniversity.trim())
    ) {
        return res.status(400).json({
            error: 'Please enter the target university.'
        });
    }

    const client = await getPool().connect();

    try {
        await client.query('BEGIN');

        // Find and lock user's profile
        const profileResult = await client.query(
            `SELECT id, coin_balance
             FROM profiles
             WHERE auth_user_id = $1
             FOR UPDATE`,
            [req.user.id]
        );

        if (profileResult.rows.length === 0) {
            await client.query('ROLLBACK');

            return res.status(404).json({
                error: 'User profile not found.'
            });
        }

        const profile = profileResult.rows[0];

        // Check coin balance
        if (profile.coin_balance < POSTING_FEE) {
            await client.query('ROLLBACK');

            return res.status(400).json({
                error: 'Insufficient coin balance.'
            });
        }

        // Deduct posting fee
        const balanceResult = await client.query(
            `UPDATE profiles
             SET coin_balance = coin_balance - $1
             WHERE id = $2
             RETURNING coin_balance`,
            [POSTING_FEE, profile.id]
        );

        const newBalance = balanceResult.rows[0].coin_balance;

        // Insert tutor post
        const postResult = await client.query(
            `INSERT INTO tutor_posts (
                user_id,
                title,
                description,
                price,
                meeting_mode,
                quota,
                schedule,
                availability_status,
                target_audience,
                target_university,
                target_department,
                status
            )
            VALUES (
                $1, $2, $3, $4, $5, $6, $7,
                'available', $8, $9, $10, 'published'
            )
            RETURNING *`,
            [
                profile.id,
                title.trim(),
                description.trim(),
                parsedPrice,
                meetingMode,
                parsedQuota,
                schedule.trim(),
                targetAudience,
                targetAudience === 'specific'
                    ? targetUniversity.trim()
                    : null,
                targetAudience === 'specific'
                    ? (typeof targetDepartment === 'string'
                        ? targetDepartment.trim() || null
                        : null)
                    : null
            ]
        );

        const post = postResult.rows[0];

        // Record coin transaction
        await client.query(
            `INSERT INTO coin_transactions (
                user_id,
                amount,
                transaction_type,
                description,
                reference_type,
                reference_id,
                balance_after
            )
            VALUES ($1, $2, 'posting_fee', $3, 'tutor_post', $4, $5)`,
            [
                profile.id,
                POSTING_FEE,
                'Tutor post publication fee',
                post.id,
                newBalance
            ]
        );

        await client.query('COMMIT');

        return res.status(201).json({
            message: 'Tutor post published successfully.',
            post,
            coinBalance: newBalance
        });

    } catch (error) {
        await client.query('ROLLBACK');

        console.error('Create tutor post error:', error.code || error.name);

        return res.status(500).json({
            error: 'Unable to publish tutor post.'
        });

    } finally {
        client.release();
    }
});

// Get tutor detail by ID
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const result = await getPool().query(
            `SELECT
                t.*,
                p.full_name AS tutor_name,
                p.username AS tutor_username,
                p.avatar_url,
                p.bio,
                p.auth_user_id AS owner_auth_user_id
             FROM tutor_posts t
             JOIN profiles p ON p.id = t.user_id
             WHERE t.id = $1
               AND t.status = 'published'`,
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Tutor post not found.'
            });
        }

        return res.json({ tutor: result.rows[0] });

    } catch (error) {
        console.error('Get tutor detail error:', error.code || error.name);

        return res.status(500).json({
            error: 'Unable to retrieve tutor details.'
        });
    }
});

// Update tutor post
router.patch('/:id', requireAuth, async (req, res) => {
    try {
        const { quota, schedule, availabilityStatus } = req.body;

        if (
            quota === undefined &&
            schedule === undefined &&
            availabilityStatus === undefined
        ) {
            return res.status(400).json({
                error: 'No changes provided.'
            });
        }

        if (
            quota !== undefined &&
            (!Number.isInteger(Number(quota)) || Number(quota) < 1)
        ) {
            return res.status(400).json({
                error: 'Quota must be at least 1.'
            });
        }

        if (
            schedule !== undefined &&
            (typeof schedule !== 'string' || !schedule.trim())
        ) {
            return res.status(400).json({
                error: 'Please enter a valid schedule.'
            });
        }

        if (
            availabilityStatus !== undefined &&
            !['available', 'not_available'].includes(availabilityStatus)
        ) {
            return res.status(400).json({
                error: 'Invalid availability status.'
            });
        }

        const result = await getPool().query(
            `UPDATE tutor_posts AS t
             SET
                quota = COALESCE($1::integer, t.quota),
                schedule = COALESCE($2::text, t.schedule),
                availability_status = COALESCE($3::text, t.availability_status)
             FROM profiles AS p
             WHERE t.id = $4
               AND t.user_id = p.id
               AND p.auth_user_id = $5
             RETURNING
                t.id,
                t.quota,
                t.schedule,
                t.availability_status`,
            [
                quota === undefined ? null : Number(quota),
                schedule === undefined ? null : schedule.trim(),
                availabilityStatus === undefined ? null : availabilityStatus,
                req.params.id,
                req.user.id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Tutor post not found or you are not its owner.'
            });
        }

        return res.json({
            message: 'Tutor post updated successfully.',
            tutor: result.rows[0]
        });

    } catch (error) {
        console.error('Update tutor post error:', error.code || error.name);

        return res.status(500).json({
            error: 'Unable to update tutor post.'
        });
    }
});

export default router;
