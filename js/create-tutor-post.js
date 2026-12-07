
import { supabase } from './supabase.js';

const form = document.getElementById('tutor-post-form');
const message = document.getElementById('post-message');
const publishButton = document.getElementById('publish-button');
const logoutButton = document.getElementById('logout-button');
// Target Audience elements
const targetAudience = document.getElementById('target-audience');
const specificAudienceFields = document.getElementById('specific-audience-fields');
const targetUniversity = document.getElementById('target-university');
const targetDepartment = document.getElementById('target-department');

let currentUser = null;
// Handle Target Audience selection
targetAudience.addEventListener('change', () => {
    const isSpecific = targetAudience.value === 'specific';

    specificAudienceFields.style.display = isSpecific ? 'block' : 'none';

    targetUniversity.required = isSpecific;
    targetDepartment.required = false;

    if (!isSpecific) {
        targetUniversity.value = '';
        targetDepartment.value = '';
    }
});

// Check login status
async function checkUser() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
        window.location.replace('login.html');
        return false;
    }

    currentUser = data.user;
    return true;
}

// Escape HTML
function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

// Show message
function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message ${type}`;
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
    if (
        !title ||
        !description ||
        !meetingMode ||
        !schedule
    ) {
        showMessage('Please complete all fields.', 'error');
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
    if (
        audience === 'specific' &&
        !university
    ) {
        showMessage('Please enter the target university.', 'error');
        return;
    }

    publishButton.disabled = true;
    publishButton.textContent = 'Publishing...';
    showMessage('', '');

    try {
        const { data, error } = await supabase.rpc(
            'create_tutor_post',
            {
                p_title: title,
                p_description: description,
                p_price: price,
                p_meeting_mode: meetingMode,
                p_quota: quota,
                p_schedule: schedule,
                p_target_audience: audience,
                p_target_university: university || null,
                p_target_department: department || null
            }
        );

        if (error) {
            console.error('Publish error:', error);

            const errorMessage = error.message.toLowerCase();

            if (errorMessage.includes('insufficient')) {
                throw new Error(
                    'Insufficient coin balance. Please top up your coins first.'
                );
            }

            throw new Error(error.message);
        }

        if (!data) {
            throw new Error('Post was not created. Please try again.');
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
        showMessage(error.message, 'error');

        publishButton.disabled = false;
        publishButton.textContent = 'Publish Post';
    }
});

// Logout
logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;

    const { error } = await supabase.auth.signOut();

    if (error) {
        alert('Unable to logout. Please try again.');
        logoutButton.disabled = false;
        return;
    }

    window.location.replace('login.html');
});

// Initialize page
await checkUser();
