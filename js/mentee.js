
import { authClient } from './neon-auth.js';

// =====================================
// TEMUTUTOR - FIND MENTEE
// =====================================

const API_URL = '/api';

const menteeList = document.getElementById('mentee-list');
const searchInput = document.getElementById('search-mentee');

const openFilterButton = document.getElementById('open-filter-button');
const filterModal = document.getElementById('mentee-filter-modal');
const closeFilterButton = document.getElementById('close-filter-button');
const filterBackdrop = document.getElementById('filter-backdrop');

const audienceFilter = document.getElementById('filter-audience');
const meetingFilter = document.getElementById('filter-meeting');
const availabilityFilter = document.getElementById('filter-availability');
const budgetFilter = document.getElementById('filter-budget');

const applyFilterButton = document.getElementById('apply-filter-button');
const resetFilterButton = document.getElementById('reset-filter-button');

const logoutButton = document.getElementById('logout-button');

let activeFilters = {
    audience: '',
    meeting: '',
    availability: '',
    budget: ''
};

let allMentees = [];
let currentUser = null;

// =====================================
// AUTHENTICATION
// =====================================

async function getToken() {
    const { data, error } = await authClient.token();

    if (error) throw error;

    if (!data?.token) {
        throw new Error('Authentication token not found. Please log in again.');
    }

    return data.token;
}

async function checkUser() {
    const { data, error } = await authClient.getSession();

    if (error || !data?.user) {
        window.location.replace('login.html');
        return false;
    }

    currentUser = data.user;
    return true;
}

// =====================================
// HELPER FUNCTIONS
// =====================================

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

function formatBudget(value) {
    if (value === null || value === undefined || value === '') {
        return 'Negotiable';
    }

    return `Rp ${Number(value).toLocaleString('id-ID')} / session`;
}

function formatAudience(mentee) {
    const labels = {
        students: 'Mahasiswa Umum',
        public: 'Masyarakat Umum',
        specific: 'Mahasiswa Khusus'
    };

    let result = labels[mentee.target_audience] || 'Target tidak ditentukan';

    if (mentee.target_audience === 'specific') {
        const details = [
            mentee.target_university,
            mentee.target_department
        ].filter(Boolean);

        if (details.length > 0) {
            result += ` — ${details.join(' / ')}`;
        }
    }

    return result;
}

// =====================================
// LOAD MENTEE DATA FROM NEON API
// =====================================

async function loadMentees() {
    menteeList.innerHTML = '<p>Loading posts...</p>';

    try {
        const token = await getToken();

        const response = await fetch(`${API_URL}/mentee-posts`, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Unable to load mentee posts.');
        }

        const posts = result.mentees || [];

        allMentees = posts.map(post => ({
            ...post,
            student_name: post.student_name || 'TemuTutor User',
            student_username: post.student_username || '',
            target_label: formatAudience(post)
        }));

        applyMenteeFilters();

    } catch (error) {
        console.error('Error loading mentees:', error);

        menteeList.innerHTML =
            '<p>Unable to load posts. Please try again later.</p>';
    }
}

// =====================================
// DISPLAY MENTEE CARDS
// =====================================

function displayMentees(mentees) {
    if (mentees.length === 0) {
        menteeList.innerHTML =
            '<p class="empty-mentee">No students are looking for tutors yet.</p>';
        return;
    }

    menteeList.innerHTML = mentees.map(mentee => {
        const isAvailable =
            mentee.availability_status === 'available';

        const isOwnPost =
            mentee.auth_user_id === currentUser.id;

        return `
            <article class="mentee-card">

                <span class="mentee-subject">
                    ${escapeHTML(mentee.target_label)}
                </span>

                <h3>${escapeHTML(mentee.title)}</h3>

                <div class="mentee-profile">
                    <strong>${escapeHTML(mentee.student_name)}</strong>
                    <span>@${escapeHTML(mentee.student_username)}</span>
                </div>

                <div class="mentee-details">

                    <p>
                        <strong>Budget:</strong>
                        ${formatBudget(mentee.budget)}
                    </p>

                    <p>
                        <strong>Required Sessions:</strong>
                        ${Number(mentee.required_sessions || 0)}
                    </p>

                    <p>
                        <strong>Meeting:</strong>
                        ${escapeHTML(mentee.meeting_mode)}
                    </p>

                    <p>
                        <strong>Schedule:</strong>
                        ${escapeHTML(mentee.schedule)}
                    </p>

                </div>

                <span class="mentee-availability ${isAvailable ? 'available' : 'unavailable'}">
                    ${isAvailable ? '● Available' : '● Not Available'}
                </span>

                ${isOwnPost
                    ? '<p class="post-owner-label">Your Post</p>'
                    : ''
                }

                <button
                    type="button"
                    class="primary-button mentee-detail-button"
                    data-mentee-id="${escapeHTML(mentee.id)}"
                >
                    Lihat Detail
                </button>

            </article>
        `;
    }).join('');

    // Handle detail button clicks
    menteeList.querySelectorAll('.mentee-detail-button').forEach(button => {
        button.addEventListener('click', () => {
            const menteeId = button.dataset.menteeId;

            if (!menteeId) return;

            window.location.href =
                `mentee-detail.html?id=${encodeURIComponent(menteeId)}`;
        });
    });
}

// =====================================
// SEARCH AND FILTER
// =====================================

function applyMenteeFilters() {
    const keyword = searchInput.value.toLowerCase().trim();

    let filteredMentees = allMentees.filter(mentee => {
        const searchableText = [
            mentee.title,
            mentee.student_name,
            mentee.student_username,
            mentee.description,
            mentee.target_label,
            mentee.schedule
        ].join(' ').toLowerCase();

        const matchesSearch =
            searchableText.includes(keyword);

        const matchesAudience =
            !activeFilters.audience ||
            mentee.target_audience === activeFilters.audience;

        const matchesMeeting =
            !activeFilters.meeting ||
            mentee.meeting_mode === activeFilters.meeting;

        const matchesAvailability =
            !activeFilters.availability ||
            mentee.availability_status === activeFilters.availability;

        return (
            matchesSearch &&
            matchesAudience &&
            matchesMeeting &&
            matchesAvailability
        );
    });

    // Sort by budget
    if (activeFilters.budget === 'lowest') {
        filteredMentees.sort((a, b) => {
            const budgetA = a.budget == null ? Infinity : Number(a.budget);
            const budgetB = b.budget == null ? Infinity : Number(b.budget);

            return budgetA - budgetB;
        });

    } else if (activeFilters.budget === 'highest') {
        filteredMentees.sort((a, b) => {
            const budgetA = a.budget == null ? -Infinity : Number(a.budget);
            const budgetB = b.budget == null ? -Infinity : Number(b.budget);

            return budgetB - budgetA;
        });
    }

    displayMentees(filteredMentees);
}

// Search updates immediately
searchInput.addEventListener('input', applyMenteeFilters);

// =====================================
// FILTER MODAL
// =====================================

openFilterButton.addEventListener('click', () => {
    filterModal.classList.add('show');
    filterModal.setAttribute('aria-hidden', 'false');
});

function closeMenteeFilterModal() {
    filterModal.classList.remove('show');
    filterModal.setAttribute('aria-hidden', 'true');
}

closeFilterButton.addEventListener('click', closeMenteeFilterModal);
filterBackdrop.addEventListener('click', closeMenteeFilterModal);

// Apply filters
applyFilterButton.addEventListener('click', () => {
    activeFilters = {
        audience: audienceFilter.value,
        meeting: meetingFilter.value,
        availability: availabilityFilter.value,
        budget: budgetFilter.value
    };

    applyMenteeFilters();
    closeMenteeFilterModal();
});

// Reset filters
resetFilterButton.addEventListener('click', () => {
    audienceFilter.value = '';
    meetingFilter.value = '';
    availabilityFilter.value = '';
    budgetFilter.value = '';

    activeFilters = {
        audience: '',
        meeting: '',
        availability: '',
        budget: ''
    };

    applyMenteeFilters();
});

// Close modal with Escape
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        closeMenteeFilterModal();
    }
});

// =====================================
// LOGOUT
// =====================================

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

// =====================================
// INITIALIZE PAGE
// =====================================

async function initializeMenteePage() {
    if (await checkUser()) {
        await loadMentees();
    }
}

initializeMenteePage();
