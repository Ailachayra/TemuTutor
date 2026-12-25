
import { authClient } from './neon-auth.js';

const form = document.getElementById('mentee-post-form');
const message = document.getElementById('post-message');
const publishButton = document.getElementById('publish-button');
const logoutButton = document.getElementById('logout-button');

const targetAudience = document.getElementById('target-audience');
const specificAudienceFields = document.getElementById('specific-audience-fields');
const targetUniversity = document.getElementById('target-university');
const targetDepartment = document.getElementById('target-department');

let currentUser = null;

// Show message
function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message ${type}`;
}

// Get current user
async function checkUser() {
    try {
        const { data, error } = await authClient.getSession();

        if (error) throw error;

        currentUser = data?.user;

        if (!currentUser) {
            window.location.replace('login.html');
            return false;
        }

        return true;
    } catch (error) {
        console.error('Authentication error:', error);
        window.location.replace('login.html');
        return false;
    }
}

// Get JWT token
async function getAuthToken() {
    const { data, error } = await authClient.token();

    if (error) throw error;

    const token = data?.token;

    if (!token) {
        throw new Error('JWT token tidak ditemukan. Silakan login ulang.');
    }

    return token;
}

// Handle target audience selection
targetAudience.addEventListener('change', () => {
    const isSpecific = targetAudience.value === 'specific';

    specificAudienceFields.style.display = isSpecific ? 'block' : 'none';
    targetUniversity.required = isSpecific;

    if (!isSpecific) {
        targetUniversity.value = '';
        targetDepartment.value = '';
    }
});

// Publish mentee post
form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!currentUser) {
        window.location.replace('login.html');
        return;
    }

    const title = document.getElementById('title').value.trim();
    const description = document.getElementById('description').value.trim();
    const budget = Number(document.getElementById('budget').value);
    const requiredSessions = Number(
        document.getElementById('required-sessions').value
    );
    const meetingMode = document.getElementById('meeting-mode').value;
    const schedule = document.getElementById('schedule').value.trim();

    const audience = targetAudience.value;
    const university = targetUniversity.value.trim();
    const department = targetDepartment.value.trim();

    if (!title || !description || !meetingMode || !schedule || !audience) {
        showMessage('Please complete all required fields.', 'error');
        return;
    }

    if (!Number.isFinite(budget) || budget < 0) {
        showMessage('Please enter a valid budget per session.', 'error');
        return;
    }

    if (!Number.isInteger(requiredSessions) || requiredSessions < 1) {
        showMessage('Required sessions must be at least 1.', 'error');
        return;
    }

    if (audience === 'specific' && !university) {
        showMessage('Please enter the target university.', 'error');
        return;
    }

    publishButton.disabled = true;
    publishButton.textContent = 'Publishing...';
    showMessage('', '');

    try {
        const token = await getAuthToken();

        const response = await fetch('/api/mentee-posts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                title,
                description,
                budget,
                meetingMode,
                schedule,
                requiredSessions,
                targetAudience: audience,
                targetUniversity: university || null,
                targetDepartment: department || null
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.error || 'Unable to publish mentee post.'
            );
        }

        showMessage(
            'Your mentee post has been published! 2,000 coins deducted.',
            'success'
        );

        publishButton.textContent = 'Published!';

        setTimeout(() => {
            window.location.replace('find-mentee.html');
        }, 1500);

    } catch (error) {
        console.error('Publish mentee post error:', error);
        showMessage(error.message || 'Unable to publish post.', 'error');

        publishButton.disabled = false;
        publishButton.textContent = 'Publish Post';
    }
});

// Logout
if (logoutButton) {
    logoutButton.addEventListener('click', async () => {
        logoutButton.disabled = true;

        try {
            const { error } = await authClient.signOut();

            if (error) throw error;

            window.location.replace('login.html');

        } catch (error) {
            console.error('Logout error:', error);
            alert('Unable to logout. Please try again.');
            logoutButton.disabled = false;
        }
    });
}

// Initialize page
if (await checkUser()) {
    console.log('Mentee post form is ready.');
}
