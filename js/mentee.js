
import { supabase } from './supabase.js';

const menteeList = document.getElementById('mentee-list');
const searchInput = document.getElementById('search-mentee');

let allMentees = [];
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

// Format budget
function formatBudget(value) {
    if (value === null || value === undefined || value === '') {
        return 'Negotiable';
    }

    return `Rp ${Number(value).toLocaleString('id-ID')} / session`;
}

// Format target audience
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

// Load mentee posts from Supabase
async function loadMentees() {
    menteeList.innerHTML = '<p>Loading posts...</p>';

    const { data, error } = await supabase
        .from('mentee_posts')
        .select(`
            id,
            user_id,
            title,
            description,
            budget,
            meeting_mode,
            schedule,
            required_sessions,
            availability_status,
            target_audience,
            target_university,
            target_department,
            created_at
        `)
        .eq('status', 'published')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error loading mentee posts:', error);
        menteeList.innerHTML =
            '<p>Unable to load posts. Please try again later.</p>';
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

    allMentees = posts.map(post => {
        const profile = profiles.find(
            item => item.id === post.user_id
        );

        return {
            ...post,
            student_name:
                profile?.full_name ||
                profile?.username ||
                'TemuTutor User',
            target_label: formatAudience(post)
        };
    });

    displayMentees(allMentees);
}

// Display mentee cards
function displayMentees(mentees) {
    if (mentees.length === 0) {
        menteeList.innerHTML =
            '<p class="empty-mentee">No students are looking for tutors yet.</p>';
        return;
    }

    menteeList.innerHTML = mentees.map(mentee => `
        <article class="mentee-card">

            <span class="mentee-subject">
                ${escapeHTML(mentee.target_label)}
            </span>

            <h3>${escapeHTML(mentee.title)}</h3>

            <p class="mentee-description">
                ${escapeHTML(mentee.description)}
            </p>

            <div class="mentee-details">

                <p>
                    <strong>Student:</strong>
                    ${escapeHTML(mentee.student_name)}
                </p>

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

                <p>
                    <strong>Availability:</strong>
                    ${mentee.availability_status === 'available'
                        ? 'Available'
                        : 'Not Available'}
                </p>

            </div>

            ${mentee.user_id === currentUser.id
                ? '<p class="post-owner-label">Your Post</p>'
                : ''
            }

        </article>
    `).join('');
}

// Search by title, student name, description, or target audience
searchInput.addEventListener('input', () => {
    const keyword = searchInput.value.toLowerCase().trim();

    const filteredMentees = allMentees.filter(mentee => {
        const searchableText = [
            mentee.title,
            mentee.student_name,
            mentee.description,
            mentee.target_label,
            mentee.schedule
        ].join(' ').toLowerCase();

        return searchableText.includes(keyword);
    });

    displayMentees(filteredMentees);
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
    await loadMentees();
}
