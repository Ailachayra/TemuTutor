
import { authClient } from './neon-auth.js';

const detailMessage = document.getElementById('detail-message');
const detailContent = document.getElementById('tutor-detail-content');
const managePostSection = document.getElementById('manage-post-section');
const editTutorPostForm = document.getElementById('edit-tutor-post-form');
const editQuotaInput = document.getElementById('edit-quota');
const editScheduleInput = document.getElementById('edit-schedule');
const managePostMessage = document.getElementById('manage-post-message');
const saveTutorChangesButton = document.getElementById('save-tutor-changes-button');
const toggleAvailabilityButton = document.getElementById('toggle-availability-button');
const manageAvailabilityText = document.getElementById('manage-availability-text');

let currentTutorPost = null;
let currentUser = null;

// Get Neon Auth session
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

// Format price
function formatPrice(value) {
    return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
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

// Load tutor details
async function loadTutorDetails() {
    const params = new URLSearchParams(window.location.search);
    const tutorId = params.get('id');

    if (!tutorId) {
        detailMessage.textContent = 'Tutor post ID was not found.';
        return;
    }

    try {
        const result = await apiRequest(
            `/api/tutor-posts/${encodeURIComponent(tutorId)}`
        );

        const tutor = result.tutor;

        if (!tutor) {
            throw new Error('Tutor post could not be found.');
        }

        currentTutorPost = tutor;

        // Tutor profile
        const tutorName = tutor.tutor_name || 'TemuTutor User';
        const tutorUsername = tutor.tutor_username
            ? `@${tutor.tutor_username}`
            : '';

        document.getElementById('tutor-name').textContent = tutorName;
        document.getElementById('tutor-username').textContent = tutorUsername;
        document.getElementById('tutor-bio').textContent =
            tutor.bio || 'No bio added yet.';
        document.getElementById('tutor-initial').textContent =
            tutorName.charAt(0).toUpperCase();

        const avatarContainer = document.getElementById('tutor-avatar');

        if (tutor.avatar_url) {
            const avatar = document.createElement('img');
            avatar.src = tutor.avatar_url;
            avatar.alt = `${tutorName} profile photo`;

            avatar.onerror = () => avatar.remove();

            avatarContainer.prepend(avatar);
        }

        // Tutor post information
        document.getElementById('tutor-title').textContent = tutor.title;
        document.getElementById('tutor-description').textContent =
            tutor.description || 'No description provided.';
        document.getElementById('tutor-price').textContent =
            `${formatPrice(tutor.price)} / session`;
        document.getElementById('tutor-quota').textContent =
            `${tutor.quota || 0} students`;
        document.getElementById('tutor-meeting').textContent =
            tutor.meeting_mode || '-';
        document.getElementById('tutor-schedule').textContent =
            tutor.schedule || '-';

        document.getElementById('tutor-audience').textContent =
            formatAudience(
                tutor.target_audience,
                tutor.target_university,
                tutor.target_department
            );

        updateAvailabilityManagement(tutor.availability_status);

        // Check post ownership using Better Auth user ID
        const isOwner = tutor.owner_auth_user_id === currentUser.id;

        document.getElementById('detail-owner-message').textContent =
            isOwner
                ? 'This is your own tutor post.'
                : 'Interested in this tutoring service? Contact the tutor through chat when available.';

        if (isOwner) {
            managePostSection.style.display = 'block';
            editQuotaInput.value = tutor.quota ?? 1;
            editScheduleInput.value = tutor.schedule ?? '';
        } else {
            managePostSection.style.display = 'none';
        }

        detailMessage.style.display = 'none';
        detailContent.style.display = 'block';

    } catch (error) {
        console.error('Tutor detail error:', error);
        detailMessage.textContent =
            error.message || 'Unable to load tutor details.';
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
        document.getElementById('tutor-availability');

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

// Save quota and schedule
editTutorPostForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!currentTutorPost) return;

    const quota = Number(editQuotaInput.value);
    const schedule = editScheduleInput.value.trim();

    if (!Number.isInteger(quota) || quota < 1) {
        showManageMessage('Quota must be at least 1 student.', 'error');
        return;
    }

    if (!schedule) {
        showManageMessage('Please enter your tutoring schedule.', 'error');
        return;
    }

    saveTutorChangesButton.disabled = true;
    saveTutorChangesButton.textContent = 'Saving...';
    showManageMessage('', '');

    try {
        const result = await apiRequest(
            `/api/tutor-posts/${encodeURIComponent(currentTutorPost.id)}`,
            {
                method: 'PATCH',
                body: JSON.stringify({ quota, schedule })
            }
        );

        const updated = result.tutor;

        currentTutorPost.quota = updated.quota;
        currentTutorPost.schedule = updated.schedule;

        document.getElementById('tutor-quota').textContent =
            `${updated.quota} students`;

        document.getElementById('tutor-schedule').textContent =
            updated.schedule;

        showManageMessage(
            'Your tutor post has been updated successfully.',
            'success'
        );

    } catch (error) {
        console.error('Update tutor post error:', error);
        showManageMessage(error.message, 'error');

    } finally {
        saveTutorChangesButton.disabled = false;
        saveTutorChangesButton.textContent = 'Save Changes';
    }
});

// Toggle availability
toggleAvailabilityButton.addEventListener('click', async () => {
    if (!currentTutorPost) return;

    const newStatus =
        currentTutorPost.availability_status === 'available'
            ? 'not_available'
            : 'available';

    toggleAvailabilityButton.disabled = true;
    toggleAvailabilityButton.textContent = 'Updating...';

    try {
        const result = await apiRequest(
            `/api/tutor-posts/${encodeURIComponent(currentTutorPost.id)}`,
            {
                method: 'PATCH',
                body: JSON.stringify({
                    availabilityStatus: newStatus
                })
            }
        );

        currentTutorPost.availability_status =
            result.tutor.availability_status;

        updateAvailabilityManagement(
            result.tutor.availability_status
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

// Initialize
if (await checkUser()) {
    await loadTutorDetails();
}
