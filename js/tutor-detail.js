
import { supabase } from './supabase.js';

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

// Check login
async function checkUser() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
        window.location.replace('login.html');
        return false;
    }

    currentUser = data.user;
    return true;
}

// Format price
function formatPrice(value) {
    return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

// Format target audience
function formatAudience(value) {
    const labels = {
        students: 'Mahasiswa Umum',
        public: 'Masyarakat Umum',
        specific: 'Mahasiswa Khusus'
    };

    return labels[value] || 'Target audience belum ditentukan';
}

// Load tutor details
async function loadTutorDetails() {
    const params = new URLSearchParams(window.location.search);
    const tutorId = params.get('id');

    if (!tutorId) {
        detailMessage.textContent =
            'Tutor post ID was not found.';
        return;
    }

    // Get tutor post
    const { data: tutor, error: tutorError } = await supabase
        .from('tutor_posts')
        .select(`
            id,
            user_id,
            title,
            description,
            price,
            meeting_mode,
            quota,
            schedule,
            availability_status,
            created_at
        `)
        .eq('id', tutorId)
        .eq('status', 'published')
        .maybeSingle();

    if (tutorError) {
        console.error('Tutor detail error:', tutorError);
        detailMessage.textContent =
            'Unable to load tutor details. Please try again.';
        return;
    }

    if (!tutor) {
        detailMessage.textContent =
            'This tutor post could not be found or is no longer published.';
        return;
    }

    // Get tutor profile
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select(`
            id,
            full_name,
            username,
            avatar_url,
            bio
        `)
        .eq('id', tutor.user_id)
        .maybeSingle();

    if (profileError) {
        console.error('Profile error:', profileError);
    }

    // Display profile
    const tutorName =
        profile?.full_name ||
        profile?.username ||
        'TemuTutor User';

    const tutorUsername = profile?.username
        ? `@${profile.username}`
        : '';

    document.getElementById('tutor-name').textContent = tutorName;
    document.getElementById('tutor-username').textContent = tutorUsername;

    document.getElementById('tutor-bio').textContent =
        profile?.bio || 'No bio added yet.';

    document.getElementById('tutor-initial').textContent =
        tutorName.charAt(0).toUpperCase();

    // Display avatar if available
    const avatarContainer = document.getElementById('tutor-avatar');

    if (profile?.avatar_url) {
        const avatar = document.createElement('img');
        avatar.src = profile.avatar_url;
        avatar.alt = `${tutorName} profile photo`;

        avatar.onerror = () => {
            avatar.remove();
        };

        avatarContainer.prepend(avatar);
    }

    // Display post information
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

    // Availability status
    const availabilityElement =
        document.getElementById('tutor-availability');

    const isAvailable =
        tutor.availability_status === 'available';

    availabilityElement.textContent =
        isAvailable ? '● Available' : '● Not Available';

    availabilityElement.className =
        `tutor-availability ${isAvailable ? 'available' : 'unavailable'}`;

    // Target audience is not yet connected to the current posting RPC.
    document.getElementById('tutor-audience').textContent =
        'Target audience information pending';

    
    // Owner information
    const isOwner = tutor.user_id === currentUser.id;

    document.getElementById('detail-owner-message').textContent =
        isOwner
            ? 'This is your own tutor post.'
            : 'Interested in this tutoring service? Contact the tutor through chat when available.';

    // Show management panel only to the post owner
    if (isOwner) {
        currentTutorPost = tutor;

        managePostSection.style.display = 'block';

        editQuotaInput.value = tutor.quota ?? 1;
        editScheduleInput.value = tutor.schedule ?? '';

        updateAvailabilityManagement(tutor.availability_status);
    } else {
        managePostSection.style.display = 'none';
    }

    // Show page
    detailMessage.style.display = 'none';
    detailContent.style.display = 'block';
}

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

// Save quota and schedule
editTutorPostForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!currentTutorPost ||
        currentTutorPost.user_id !== currentUser.id) {
        return;
    }

    const quota = Number(editQuotaInput.value);
    const schedule = editScheduleInput.value.trim();

    if (!Number.isInteger(quota) || quota < 1) {
        managePostMessage.textContent =
            'Quota must be at least 1 student.';
        managePostMessage.className = 'form-message error';
        return;
    }

    if (!schedule) {
        managePostMessage.textContent =
            'Please enter your tutoring schedule.';
        managePostMessage.className = 'form-message error';
        return;
    }

    saveTutorChangesButton.disabled = true;
    saveTutorChangesButton.textContent = 'Saving...';

    managePostMessage.textContent = '';

    const { data, error } = await supabase
        .from('tutor_posts')
        .update({
            quota: quota,
            schedule: schedule
        })
        .eq('id', currentTutorPost.id)
        .eq('user_id', currentUser.id)
        .select('id, quota, schedule')
        .maybeSingle();

    if (error || !data) {
        console.error('Update tutor post error:', error);

        managePostMessage.textContent =
            error?.message || 'Unable to update this post.';

        managePostMessage.className = 'form-message error';
    } else {
        currentTutorPost.quota = data.quota;
        currentTutorPost.schedule = data.schedule;

        document.getElementById('tutor-quota').textContent =
            `${data.quota} students`;

        document.getElementById('tutor-schedule').textContent =
            data.schedule;

        managePostMessage.textContent =
            'Your tutor post has been updated successfully.';

        managePostMessage.className = 'form-message success';
    }

    saveTutorChangesButton.disabled = false;
    saveTutorChangesButton.textContent = 'Save Changes';
});

// Toggle availability
toggleAvailabilityButton.addEventListener('click', async () => {
    if (!currentTutorPost ||
        currentTutorPost.user_id !== currentUser.id) {
        return;
    }

    const newStatus =
        currentTutorPost.availability_status === 'available'
            ? 'not_available'
            : 'available';

    toggleAvailabilityButton.disabled = true;
    toggleAvailabilityButton.textContent = 'Updating...';

    const { data, error } = await supabase
        .from('tutor_posts')
        .update({
            availability_status: newStatus
        })
        .eq('id', currentTutorPost.id)
        .eq('user_id', currentUser.id)
        .select('id, availability_status')
        .maybeSingle();

    if (error || !data) {
        console.error('Availability update error:', error);

        managePostMessage.textContent =
            error?.message || 'Unable to update availability.';

        managePostMessage.className = 'form-message error';
    } else {
        currentTutorPost.availability_status =
            data.availability_status;

        updateAvailabilityManagement(data.availability_status);

        managePostMessage.textContent =
            `Availability changed to ${
                data.availability_status === 'available'
                    ? 'Available'
                    : 'Not Available'
            }.`;

        managePostMessage.className = 'form-message success';
    }

    toggleAvailabilityButton.disabled = false;
});

// Logout
document.getElementById('logout-button').addEventListener('click', async () => {
    const button = document.getElementById('logout-button');
    button.disabled = true;

    const { error } = await supabase.auth.signOut();

    if (error) {
        alert('Unable to logout. Please try again.');
        button.disabled = false;
        return;
    }

    window.location.replace('login.html');
});

// Initialize
if (await checkUser()) {
    await loadTutorDetails();
}
