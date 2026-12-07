
import { supabase } from './supabase.js';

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

let activeFilters = {
    audience: '',
    meeting: '',
    availability: '',
    price: ''
};


let allTutors = [];
let currentUser = null;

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

// Escape text before inserting into HTML
function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

// Format target audience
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

// Get tutor data from Supabase
async function loadTutors() {
    tutorList.innerHTML = '<p>Loading tutors...</p>';
    
    const { data, error } = await supabase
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
            target_audience,
            target_university,
            target_department,
            created_at
        `)
        .eq('status', 'published')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error loading tutors:', error);
        tutorList.innerHTML =
            '<p>Unable to load tutors. Please try again later.</p>';
        return;
    }

    const posts = data || [];
    const userIds = [...new Set(posts.map(post => post.user_id))];

    let profiles = [];

    if (userIds.length > 0) {
        const { data: profileData, error: profileError } = await supabase
            .from('profiles')
            .select('id, full_name, username')
            .in('id', userIds);

        if (profileError) {
            console.error('Error loading profiles:', profileError);
        } else {
            profiles = profileData || [];
        }
    }

    allTutors = posts.map(post => {
        const profile = profiles.find(
            item => item.id === post.user_id
        );

        return {
            ...post,
            tutor_name:
                profile?.full_name ||
                profile?.username ||
                'TemuTutor User',
            tutor_username: profile?.username || '',
            target_label: formatAudience(post)
        };
    });

    applyTutorFilters();
}

// Display tutor cards

function displayTutors(tutors) {
    if (tutors.length === 0) {
        tutorList.innerHTML = '<p>No tutors found yet.</p>';
        return;
    }

    tutorList.innerHTML = tutors.map(tutor => {
        const isAvailable =
            tutor.availability_status === 'available';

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

                ${tutor.user_id === currentUser.id
                    ? '<p class="post-owner-label">Your Post</p>'
                    : ''
                }

            </article>
        `;
    }).join('');

    // Handle Detail button clicks
    tutorList.querySelectorAll('.tutor-detail-button').forEach(button => {
        button.addEventListener('click', () => {
            const tutorId = button.dataset.tutorId;

            window.location.href =
                `tutor-detail.html?id=${encodeURIComponent(tutorId)}`;
        });
    });
}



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

// Open modal
openFilterButton.addEventListener('click', () => {
    filterModal.classList.add('show');
    filterModal.setAttribute('aria-hidden', 'false');
});

// Close modal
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

// Close modal with Escape key
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        closeTutorFilterModal();
    }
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

// Initialize page
if (await checkUser()) {
    await loadTutors();
}
