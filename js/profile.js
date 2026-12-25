
import { authClient } from './neon-auth.js';

// Profile elements
const profileName = document.getElementById('profile-name');
const profileUsername = document.getElementById('profile-username');
const profileEmail = document.getElementById('profile-email');
const profileBio = document.getElementById('profile-bio');
const profileAvatar = document.getElementById('profile-avatar');
const coinBalance = document.getElementById('coin-balance');
const transactionList = document.getElementById('transaction-list');

const logoutButton = document.getElementById('logout-button');

let currentUser = null;
let currentProfile = null;

// Get Neon JWT
async function getToken() {
    const { data, error } = await authClient.token();

    if (error) throw error;

    const token = data?.token;

    if (!token) {
        throw new Error('Authentication token not found.');
    }

    return token;
}

// Call backend API
async function apiRequest(endpoint) {
    const token = await getToken();

    const response = await fetch(
        `/api/profile/${endpoint}`,
        {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.error || 'Request failed.');
    }

    return result;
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

// Load profile information
async function loadProfile() {
    const result = await apiRequest('me');

    currentProfile = result.profile;

    const fullName = currentProfile.full_name || 'TemuTutor User';
    const username = currentProfile.username || 'user';

    profileName.textContent = fullName;
    profileUsername.textContent = `@${username}`;
    profileEmail.textContent = currentUser.email || '';
    profileBio.textContent = currentProfile.bio || 'No bio added yet.';

    coinBalance.textContent = Number(
        currentProfile.coin_balance || 0
    ).toLocaleString('id-ID');

    if (currentProfile.avatar_url) {
        const avatar = document.createElement('img');
        avatar.src = currentProfile.avatar_url;
        avatar.alt = 'Profile picture';

        avatar.onerror = () => {
            avatar.remove();
            profileAvatar.textContent = fullName.charAt(0).toUpperCase();
        };

        profileAvatar.replaceChildren(avatar);
    } else {
        profileAvatar.textContent = fullName.charAt(0).toUpperCase();
    }
}

// Load transaction history
async function loadTransactions() {
    const result = await apiRequest('transactions');
    const transactions = result.transactions || [];

    if (transactions.length === 0) {
        transactionList.innerHTML =
            '<p class="empty-transaction">No transactions yet.</p>';
        return;
    }

    transactionList.innerHTML = transactions.map(transaction => {
        const isTopUp =
            transaction.transaction_type === 'top_up_manual';

        const title = isTopUp ? 'Coin Top Up' : 'Posting Fee';
        const sign = isTopUp ? '+' : '-';

        const date = new Date(transaction.created_at)
            .toLocaleString('id-ID', {
                dateStyle: 'medium',
                timeStyle: 'short'
            });

        return `
            <article class="transaction-item">
                <div class="transaction-icon ${isTopUp ? 'top-up' : 'posting'}">
                    ${isTopUp ? '＋' : '−'}
                </div>

                <div class="transaction-info">
                    <h3>${title}</h3>
                    <p>${escapeHTML(transaction.description || '')}</p>
                    <small>${escapeHTML(date)}</small>
                </div>

                <div class="transaction-amount">
                    <strong class="${isTopUp ? 'amount-in' : 'amount-out'}">
                        ${sign}${Number(transaction.amount).toLocaleString('id-ID')}
                    </strong>
                    <small>
                        Balance: ${Number(transaction.balance_after).toLocaleString('id-ID')}
                    </small>
                </div>
            </article>
        `;
    }).join('');
}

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

// Initialize profile page
async function initializeProfile() {
    try {
        if (!(await checkUser())) return;

        await loadProfile();
        await loadTransactions();

    } catch (error) {
        console.error('Profile initialization error:', error);

        profileName.textContent = 'Unable to load profile';

        transactionList.innerHTML =
            '<p>Unable to load transaction history.</p>';
    }
}

initializeProfile();
