
import express from 'express';
import { getPool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const POSTING_FEE = 2000;

// GET: Retrieve all published mentee posts
router.get('/', requireAuth, async (req, res) => {
    try {
        const result = await getPool().query(
            `SELECT
                m.id,
                m.user_id,
                p.auth_user_id,
                m.title,
                m.description,
                m.budget,
                m.meeting_mode,
                m.schedule,
                m.required_sessions,
                m.availability_status,
                m.target_audience,
                m.target_university,
                m.target_department,
                m.created_at,
                p.full_name AS student_name,
                p.username AS student_username
             FROM mentee_posts m
             JOIN profiles p ON p.id = m.user_id
             WHERE m.status = 'published'
             ORDER BY m.created_at DESC`
        );

        return res.json({ mentees: result.rows });
    } catch (error) {
        console.error('Get mentee posts error:', error.code || error.name);
        return res.status(500).json({
            error: 'Unable to retrieve mentee posts.'
        });
    }
});

// GET: Retrieve one mentee post detail
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const result = await getPool().query(
            `SELECT
                m.id,
                m.user_id,
                m.title,
                m.description,
                m.budget,
                m.meeting_mode,
                m.schedule,
                m.required_sessions,
                m.availability_status,
                m.target_audience,
                m.target_university,
                m.target_department,
                m.created_at,
                p.auth_user_id AS owner_auth_user_id,
                p.full_name AS student_name,
                p.username AS student_username,
                p.avatar_url,
                p.bio
             FROM mentee_posts m
             JOIN profiles p ON p.id = m.user_id
             WHERE m.id = $1
               AND m.status = 'published'`,
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Mentee post not found.'
            });
        }

        return res.json({ mentee: result.rows[0] });
    } catch (error) {
        console.error('Get mentee detail error:', error.code || error.name);
        return res.status(500).json({
            error: 'Unable to retrieve mentee details.'
        });
    }
});

// POST: Create mentee post
router.post('/', requireAuth, async (req, res) => {
    const {
        title,
        description,
        budget,
        meetingMode,
        schedule,
        requiredSessions,
        targetAudience,
        targetUniversity,
        targetDepartment
    } = req.body;

    if (
        !title?.trim() ||
        !description?.trim() ||
        !meetingMode ||
        !schedule?.trim() ||
        !targetAudience
    ) {
        return res.status(400).json({
            error: 'Please complete all required fields.'
        });
    }

    const validMeetingModes = ['Online', 'Offline', 'Both'];
    const validAudiences = ['students', 'public', 'specific'];

    if (!validMeetingModes.includes(meetingMode)) {
        return res.status(400).json({ error: 'Invalid meeting mode.' });
    }

    if (!validAudiences.includes(targetAudience)) {
        return res.status(400).json({ error: 'Invalid target audience.' });
    }

    const parsedBudget = Number(budget);
    const parsedSessions = Number(requiredSessions);

    if (!Number.isFinite(parsedBudget) || parsedBudget < 0) {
        return res.status(400).json({ error: 'Please enter a valid budget.' });
    }

    if (!Number.isInteger(parsedSessions) || parsedSessions < 1) {
        return res.status(400).json({
            error: 'Required sessions must be at least 1.'
        });
    }

    if (targetAudience === 'specific' && !targetUniversity?.trim()) {
        return res.status(400).json({
            error: 'Please enter the target university.'
        });
    }

    const client = await getPool().connect();

    try {
        await client.query('BEGIN');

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

        if (Number(profile.coin_balance) < POSTING_FEE) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                error: 'Insufficient coin balance. Please top up your coins first.'
            });
        }

        const balanceResult = await client.query(
            `UPDATE profiles
             SET coin_balance = coin_balance - $1
             WHERE id = $2
             RETURNING coin_balance`,
            [POSTING_FEE, profile.id]
        );

        const newBalance = balanceResult.rows[0].coin_balance;

        const postResult = await client.query(
            `INSERT INTO mentee_posts (
                user_id, title, description, budget,
                meeting_mode, schedule, required_sessions,
                availability_status, target_audience,
                target_university, target_department, status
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
                parsedBudget,
                meetingMode,
                schedule.trim(),
                parsedSessions,
                targetAudience,
                targetAudience === 'specific' ? targetUniversity.trim() : null,
                targetAudience === 'specific' ? targetDepartment?.trim() || null : null
            ]
        );

        const post = postResult.rows[0];

        await client.query(
            `INSERT INTO coin_transactions (
                user_id, amount, transaction_type, description,
                reference_type, reference_id, balance_after
             )
             VALUES ($1, $2, 'posting_fee', $3, 'mentee_post', $4, $5)`,
            [
                profile.id,
                POSTING_FEE,
                'Mentee post publication fee',
                post.id,
                newBalance
            ]
        );

        await client.query('COMMIT');

        return res.status(201).json({
            message: 'Mentee post published successfully.',
            post,
            coinBalance: newBalance
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Create mentee post error:', error.code || error.name);
        return res.status(500).json({
            error: 'Unable to publish mentee post.'
        });
    } finally {
        client.release();
    }
});

// PATCH: Update own mentee post
router.patch('/:id', requireAuth, async (req, res) => {
    const { requiredSessions, schedule, availabilityStatus } = req.body;

    const updates = [];
    const values = [];
    let index = 1;

    if (requiredSessions !== undefined) {
        const parsedSessions = Number(requiredSessions);

        if (!Number.isInteger(parsedSessions) || parsedSessions < 1) {
            return res.status(400).json({
                error: 'Required sessions must be at least 1.'
            });
        }

        updates.push(`required_sessions = $${index++}`);
        values.push(parsedSessions);
    }

    if (schedule !== undefined) {
        if (typeof schedule !== 'string' || !schedule.trim()) {
            return res.status(400).json({
                error: 'Please enter a valid schedule.'
            });
        }

        updates.push(`schedule = $${index++}`);
        values.push(schedule.trim());
    }

    if (availabilityStatus !== undefined) {
        if (!['available', 'not_available'].includes(availabilityStatus)) {
            return res.status(400).json({
                error: 'Invalid availability status.'
            });
        }

        updates.push(`availability_status = $${index++}`);
        values.push(availabilityStatus);
    }

    if (updates.length === 0) {
        return res.status(400).json({
            error: 'No valid fields provided for update.'
        });
    }

    values.push(req.params.id);
    values.push(req.user.id);

    try {
        const result = await getPool().query(
            `UPDATE mentee_posts AS m
             SET ${updates.join(', ')}
             FROM profiles AS p
             WHERE m.id = $${index++}
               AND m.user_id = p.id
               AND p.auth_user_id = $${index}
               AND m.status = 'published'
             RETURNING m.*`,
            values
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Mentee post not found or you are not authorized to update it.'
            });
        }

        return res.json({
            message: 'Mentee post updated successfully.',
            mentee: result.rows[0]
        });
    } catch (error) {
        console.error('Update mentee post error:', error.code || error.name);
        return res.status(500).json({
            error: 'Unable to update mentee post.'
        });
    }
});

export default router;
