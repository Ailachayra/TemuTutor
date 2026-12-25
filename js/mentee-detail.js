
import { authClient } from './neon-auth.js';

const detailMessage = document.getElementById('detail-message');
const detailContent = document.getElementById('mentee-detail-content');
const managePostSection = document.getElementById('manage-post-section');

const editMenteePostForm = document.getElementById('edit-mentee-post-form');
const editSessionsInput = document.getElementById('edit-sessions');
const editScheduleInput = document.getElementById('edit-schedule');
const managePostMessage = document.getElementById('manage-post-message');

const saveChangesButton = document.getElementById('save-mentee-changes-button');
const toggleAvailabilityButton = document.getElementById('toggle-availability-button');
const manageAvailabilityText = document.getElementById('manage-availability-text');

let currentMenteePost = null;
let currentUser = null;

// Check Neon Auth session
async function checkUser() {
    const { data, error } = await authClient.getSession();

    if (error || !data?.user) {
        window.location.replace('login.html');
        return false;
    }

    currentUser = data.user;
    return true;
}

// Get JWT token
async function getAuthToken() {
    const { data, error } = await authClient.token();

    if (error) throw error;

    const token = data?.token;

    if (!token) {
        throw new Error('Authentication token not found. Please log in again.');
    }

    return token;
}

// API helper
async function apiRequest(url, options = {}) {
    const token = await getAuthToken();

    const response = await fetch(`${url}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.headers || {})
        }
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(result.error || 'Request failed.');
    }

    return result;
}

// Format budget
function formatBudget(value) {
    if (value === null || value === undefined || value === '') {
        return 'Negotiable';
    }

    return `Rp ${Number(value).toLocaleString('id-ID')} / session`;
}

// Format target audience
function formatAudience(value, university, department) {
    const labels = {
        students: 'Mahasiswa Umum',
        public: 'Masyarakat Umum',
        specific: 'Mahasiswa Khusus'
    };

    let result = labels[value] || 'Target audience belum ditentukan';

    if (value === 'specific') {
        const details = [university, department].filter(Boolean);

        if (details.length > 0) {
            result += ` — ${details.join(' / ')}`;
        }
    }

    return result;
}

// Load mentee details
async function loadMenteeDetails() {
    const params = new URLSearchParams(window.location.search);
    const menteeId = params.get('id');

    if (!menteeId) {
        detailMessage.textContent = 'Mentee post ID was not found.';
        return;
    }

    try {
        const result = await apiRequest(
            `/api/mentee-posts/${encodeURIComponent(menteeId)}`
        );

        const mentee = result.mentee;

        if (!mentee) {
            throw new Error('Mentee post could not be found.');
        }

        currentMenteePost = mentee;

        // Student profile
        const studentName = mentee.student_name || 'TemuTutor User';
        const studentUsername = mentee.student_username
            ? `@${mentee.student_username}`
            : '';

        document.getElementById('mentee-name').textContent = studentName;
        document.getElementById('mentee-username').textContent = studentUsername;
        document.getElementById('mentee-bio').textContent =
            mentee.bio || 'No bio added yet.';

        document.getElementById('mentee-initial').textContent =
            studentName.charAt(0).toUpperCase();

        const avatarContainer = document.getElementById('mentee-avatar');

        if (mentee.avatar_url) {
            const avatar = document.createElement('img');
            avatar.src = mentee.avatar_url;
            avatar.alt = `${studentName} profile photo`;
            avatar.onerror = () => avatar.remove();
            avatarContainer.prepend(avatar);
        }

        // Post details
        document.getElementById('mentee-title').textContent = mentee.title;

        document.getElementById('mentee-description').textContent =
            mentee.description || 'No description provided.';

        document.getElementById('mentee-budget').textContent =
            formatBudget(mentee.budget);

        document.getElementById('mentee-sessions').textContent =
            `${mentee.required_sessions || 0} sessions`;

        document.getElementById('mentee-meeting').textContent =
            mentee.meeting_mode || '-';

        document.getElementById('mentee-schedule').textContent =
            mentee.schedule || '-';

        document.getElementById('mentee-audience').textContent =
            formatAudience(
                mentee.target_audience,
                mentee.target_university,
                mentee.target_department
            );

        updateAvailabilityManagement(mentee.availability_status);

        // Check post ownership
        const isOwner = mentee.owner_auth_user_id === currentUser.id;

        document.getElementById('detail-owner-message').textContent =
            isOwner
                ? 'This is your own mentee post.'
                : 'Interested in this learning request? Contact the student through chat when available.';

        if (isOwner) {
            managePostSection.style.display = 'block';
            editSessionsInput.value = mentee.required_sessions ?? 1;
            editScheduleInput.value = mentee.schedule ?? '';
        } else {
            managePostSection.style.display = 'none';
        }

        detailMessage.style.display = 'none';
        detailContent.style.display = 'block';

    } catch (error) {
        console.error('Mentee detail error:', error);

        detailMessage.textContent =
            error.message || 'Unable to load mentee details.';

        detailMessage.style.display = 'block';
        detailContent.style.display = 'none';
    }
}

// Update availability display
function updateAvailabilityManagement(status) {
    const isAvailable = status === 'available';

    manageAvailabilityText.textContent =
        `Current status: ${isAvailable ? 'Available' : 'Not Available'}`;

    toggleAvailabilityButton.textContent =
        isAvailable ? 'Set as Not Available' : 'Set as Available';

    toggleAvailabilityButton.className =
        isAvailable
            ? 'availability-toggle-button'
            : 'availability-toggle-button activate';

    const availabilityElement =
        document.getElementById('mentee-availability');

    availabilityElement.textContent =
        isAvailable ? '● Available' : '● Not Available';

    availabilityElement.className =
        `tutor-availability ${isAvailable ? 'available' : 'unavailable'}`;
}

// Show management message
function showManageMessage(text, type) {
    managePostMessage.textContent = text;
    managePostMessage.className = `form-message ${type}`;
}

// Save required sessions and schedule
editMenteePostForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!currentMenteePost) return;

    const requiredSessions = Number(editSessionsInput.value);
    const schedule = editScheduleInput.value.trim();

    if (!Number.isInteger(requiredSessions) || requiredSessions < 1) {
        showManageMessage('Required sessions must be at least 1.', 'error');
        return;
    }

    if (!schedule) {
        showManageMessage('Please enter your preferred schedule.', 'error');
        return;
    }

    saveChangesButton.disabled = true;
    saveChangesButton.textContent = 'Saving...';
    showManageMessage('', '');

    try {
        const result = await apiRequest(
            `/api/mentee-posts/${encodeURIComponent(currentMenteePost.id)}`,
            {
                method: 'PATCH',
                body: JSON.stringify({
                    requiredSessions,
                    schedule
                })
            }
        );

        const updated = result.mentee;

        currentMenteePost.required_sessions = updated.required_sessions;
        currentMenteePost.schedule = updated.schedule;

        document.getElementById('mentee-sessions').textContent =
            `${updated.required_sessions} sessions`;

        document.getElementById('mentee-schedule').textContent =
            updated.schedule;

        showManageMessage(
            'Your mentee post has been updated successfully.',
            'success'
        );

    } catch (error) {
        console.error('Update mentee post error:', error);
        showManageMessage(error.message, 'error');

    } finally {
        saveChangesButton.disabled = false;
        saveChangesButton.textContent = 'Save Changes';
    }
});

// Toggle availability
toggleAvailabilityButton.addEventListener('click', async () => {
    if (!currentMenteePost) return;

    const newStatus =
        currentMenteePost.availability_status === 'available'
            ? 'not_available'
            : 'available';

    toggleAvailabilityButton.disabled = true;
    toggleAvailabilityButton.textContent = 'Updating...';

    try {
        const result = await apiRequest(
            `/api/mentee-posts/${encodeURIComponent(currentMenteePost.id)}`,
            {
                method: 'PATCH',
                body: JSON.stringify({
                    availabilityStatus: newStatus
                })
            }
        );

        currentMenteePost.availability_status =
            result.mentee.availability_status;

        updateAvailabilityManagement(
            result.mentee.availability_status
        );

        showManageMessage(
            `Availability changed to ${
                newStatus === 'available' ? 'Available' : 'Not Available'
            }.`,
            'success'
        );

    } catch (error) {
        console.error('Availability update error:', error);
        showManageMessage(error.message, 'error');

    } finally {
        toggleAvailabilityButton.disabled = false;
    }
});

// Logout
document.getElementById('logout-button').addEventListener('click', async () => {
    const button = document.getElementById('logout-button');
    button.disabled = true;

    try {
        const { error } = await authClient.signOut();

        if (error) throw error;

        window.location.replace('login.html');

    } catch (error) {
        console.error('Logout error:', error);
        alert('Unable to logout. Please try again.');
        button.disabled = false;
    }
});

// Initialize page
if (await checkUser()) {
    await loadMenteeDetails();
}
