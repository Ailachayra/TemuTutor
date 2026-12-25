import { authClient } from './neon-auth.js';

const form = document.getElementById('tutor-post-form');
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

// Get authentication token
async function getToken() {
    const { data, error } = await authClient.token();

    if (error) throw error;

    if (!data?.token) {
        throw new Error('Authentication token not found. Please log in again.');
    }

    return data.token;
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

// Check login status
async function checkUser() {
    const { data, error } = await authClient.getSession();

    if (error || !data?.user) {
        window.location.replace('login.html');
        return false;
    }

    currentUser = data.user;
    return true;
}

// Publish tutor post
form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!currentUser) {
        window.location.replace('login.html');
        return;
    }

    const title = document.getElementById('title').value.trim();
    const description = document.getElementById('description').value.trim();
    const price = Number(document.getElementById('price').value);
    const quota = Number(document.getElementById('quota').value);
    const meetingMode = document.getElementById('meeting-mode').value;
    const schedule = document.getElementById('schedule').value.trim();

    const audience = targetAudience.value;
    const university = targetUniversity.value.trim();
    const department = targetDepartment.value.trim();

    // Validate required fields
    if (!title || !description || !meetingMode || !schedule || !audience) {
        showMessage('Please complete all required fields.', 'error');
        return;
    }

    if (!Number.isFinite(price) || price < 0) {
        showMessage('Please enter a valid price per session.', 'error');
        return;
    }

    if (!Number.isInteger(quota) || quota < 1) {
        showMessage('Quota must be at least 1 student.', 'error');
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
        const token = await getToken();

        const response = await fetch(
            '/api/tutor-posts',
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    title,
                    description,
                    price,
                    meetingMode,
                    quota,
                    schedule,
                    targetAudience: audience,
                    targetUniversity: university || null,
                    targetDepartment: department || null
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Unable to publish tutor post.');
        }

        showMessage(
            'Your tutor post has been published! 2,000 coins deducted.',
            'success'
        );

        publishButton.textContent = 'Published!';

        setTimeout(() => {
            window.location.replace('find-tutor.html');
        }, 1500);

    } catch (error) {
        console.error('Publish tutor post error:', error);

        showMessage(error.message, 'error');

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
    console.log('Tutor post form is ready.');
}
