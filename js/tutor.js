
import { authClient } from './neon-auth.js';

// =====================================
// TEMUTUTOR - FIND TUTOR
// =====================================

const API_URL = '/api';

const tutorList = document.getElementById('tutor-list');
const searchInput = document.getElementById('search-tutor');

const openFilterButton = document.getElementById('open-filter-button');
const filterModal = document.getElementById('tutor-filter-modal');
const closeFilterButton = document.getElementById('close-filter-button');
const filterBackdrop = document.getElementById('filter-backdrop');

const audienceFilter = document.getElementById('filter-audience');
const meetingFilter = document.getElementById('filter-meeting');
const availabilityFilter = document.getElementById('filter-availability');
const priceFilter = document.getElementById('filter-price');

const applyFilterButton = document.getElementById('apply-filter-button');
const resetFilterButton = document.getElementById('reset-filter-button');

const logoutButton = document.getElementById('logout-button');

let activeFilters = {
    audience: '',
    meeting: '',
    availability: '',
    price: ''
};

let allTutors = [];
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

function formatAudience(tutor) {
    const labels = {
        students: 'Mahasiswa Umum',
        public: 'Masyarakat Umum',
        specific: 'Mahasiswa Khusus'
    };

    let result = labels[tutor.target_audience] || 'Target tidak ditentukan';

    if (tutor.target_audience === 'specific') {
        const details = [
            tutor.target_university,
            tutor.target_department
        ].filter(Boolean);

        if (details.length > 0) {
            result += ` — ${details.join(' / ')}`;
        }
    }

    return result;
}

// =====================================
// LOAD TUTOR DATA FROM NEON API
// =====================================

async function loadTutors() {
    tutorList.innerHTML = '<p>Loading tutors...</p>';

    try {
        const token = await getToken();

        const response = await fetch(`${API_URL}/tutor-posts`, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Unable to load tutors.');
        }

        const posts = result.tutors || [];

        allTutors = posts.map(post => ({
            ...post,
            tutor_name: post.tutor_name || 'TemuTutor User',
            tutor_username: post.tutor_username || '',
            target_label: formatAudience(post)
        }));

        applyTutorFilters();

    } catch (error) {
        console.error('Error loading tutors:', error);

        tutorList.innerHTML =
            '<p>Unable to load tutors. Please try again later.</p>';
    }
}

// =====================================
// DISPLAY TUTOR CARDS
// =====================================

function displayTutors(tutors) {
    if (tutors.length === 0) {
        tutorList.innerHTML = '<p>No tutors found yet.</p>';
        return;
    }

    tutorList.innerHTML = tutors.map(tutor => {
        const isAvailable =
            tutor.availability_status === 'available';

        const isOwnPost =
            tutor.auth_user_id === currentUser.id;

        return `
            <article class="tutor-card">

                <span class="tutor-subject">
                    ${escapeHTML(tutor.target_label)}
                </span>

                <h3>${escapeHTML(tutor.title)}</h3>

                <div class="tutor-profile">
                    <strong>${escapeHTML(tutor.tutor_name)}</strong>
                    <span>@${escapeHTML(tutor.tutor_username)}</span>
                </div>

                <div class="tutor-details">
                    <p>
                        <strong>Price:</strong>
                        Rp ${Number(tutor.price || 0).toLocaleString('id-ID')} / session
                    </p>

                    <p>
                        <strong>Meeting:</strong>
                        ${escapeHTML(tutor.meeting_mode)}
                    </p>

                    <p>
                        <strong>Schedule:</strong>
                        ${escapeHTML(tutor.schedule)}
                    </p>
                </div>

                <span class="tutor-availability ${isAvailable ? 'available' : 'unavailable'}">
                    ${isAvailable ? '● Available' : '● Not Available'}
                </span>

                <button
                    type="button"
                    class="tutor-detail-button"
                    data-tutor-id="${escapeHTML(tutor.id)}"
                    ${!isAvailable ? 'disabled' : ''}
                >
                    Lihat Detail
                </button>

                ${isOwnPost
                    ? '<p class="post-owner-label">Your Post</p>'
                    : ''
                }

            </article>
        `;
    }).join('');

    // Handle detail button clicks
    tutorList.querySelectorAll('.tutor-detail-button').forEach(button => {
        button.addEventListener('click', () => {
            const tutorId = button.dataset.tutorId;

            window.location.href =
                `tutor-detail.html?id=${encodeURIComponent(tutorId)}`;
        });
    });
}

// =====================================
// SEARCH AND FILTER
// =====================================

function applyTutorFilters() {
    const keyword = searchInput.value.toLowerCase().trim();

    let filteredTutors = allTutors.filter(tutor => {
        const matchesSearch =
            (tutor.title || '').toLowerCase().includes(keyword) ||
            (tutor.tutor_name || '').toLowerCase().includes(keyword) ||
            (tutor.tutor_username || '').toLowerCase().includes(keyword);

        const matchesAudience =
            !activeFilters.audience ||
            tutor.target_audience === activeFilters.audience;

        const matchesMeeting =
            !activeFilters.meeting ||
            tutor.meeting_mode === activeFilters.meeting;

        const matchesAvailability =
            !activeFilters.availability ||
            tutor.availability_status === activeFilters.availability;

        return (
            matchesSearch &&
            matchesAudience &&
            matchesMeeting &&
            matchesAvailability
        );
    });

    if (activeFilters.price === 'lowest') {
        filteredTutors.sort(
            (a, b) => Number(a.price || 0) - Number(b.price || 0)
        );
    } else if (activeFilters.price === 'highest') {
        filteredTutors.sort(
            (a, b) => Number(b.price || 0) - Number(a.price || 0)
        );
    }

    displayTutors(filteredTutors);
}

// Search updates immediately
searchInput.addEventListener('input', applyTutorFilters);

// =====================================
// FILTER MODAL
// =====================================

openFilterButton.addEventListener('click', () => {
    filterModal.classList.add('show');
    filterModal.setAttribute('aria-hidden', 'false');
});

function closeTutorFilterModal() {
    filterModal.classList.remove('show');
    filterModal.setAttribute('aria-hidden', 'true');
}

closeFilterButton.addEventListener('click', closeTutorFilterModal);
filterBackdrop.addEventListener('click', closeTutorFilterModal);

// Apply filters
applyFilterButton.addEventListener('click', () => {
    activeFilters = {
        audience: audienceFilter.value,
        meeting: meetingFilter.value,
        availability: availabilityFilter.value,
        price: priceFilter.value
    };

    applyTutorFilters();
    closeTutorFilterModal();
});

// Reset filters
resetFilterButton.addEventListener('click', () => {
    audienceFilter.value = '';
    meetingFilter.value = '';
    availabilityFilter.value = '';
    priceFilter.value = '';

    activeFilters = {
        audience: '',
        meeting: '',
        availability: '',
        price: ''
    };

    applyTutorFilters();
});

// Close modal with Escape
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        closeTutorFilterModal();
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

async function initializeTutorPage() {
    if (await checkUser()) {
        await loadTutors();
    }
}

initializeTutorPage();
