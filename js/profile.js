
import { supabase } from './supabase.js';

const profileName = document.getElementById('profile-name');
const profileUsername = document.getElementById('profile-username');
const profileEmail = document.getElementById('profile-email');
const profileBio = document.getElementById('profile-bio');
const profileAvatar = document.getElementById('profile-avatar');
const coinBalance = document.getElementById('coin-balance');
const transactionList = document.getElementById('transaction-list');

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

// Load profile information
async function loadProfile() {
    const { data, error } = await supabase
        .from('profiles')
        .select('full_name, username, avatar_url, bio, coin_balance')
        .eq('id', currentUser.id)
        .single();

    if (error) {
        console.error('Profile error:', error);
        profileName.textContent = 'Unable to load profile';
        return;
    }

    const fullName = data.full_name || 'TemuTutor User';
    const username = data.username || 'user';

    profileName.textContent = fullName;
    profileUsername.textContent = `@${username}`;
    profileEmail.textContent = currentUser.email || '';
    profileBio.textContent = data.bio || 'No bio added yet.';
    coinBalance.textContent = Number(data.coin_balance || 0).toLocaleString('id-ID');

    if (data.avatar_url) {
        profileAvatar.innerHTML = `
            <img
                src="${escapeHTML(data.avatar_url)}"
                alt="Profile picture"
            >
        `;
    } else {
        profileAvatar.textContent = fullName.charAt(0).toUpperCase();
    }
}

// Load transaction history
async function loadTransactions() {
    const { data, error } = await supabase
        .from('coin_transactions')
        .select('amount, transaction_type, description, balance_after, created_at')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false })
        .limit(20);

    if (error) {
        console.error('Transaction error:', error);
        transactionList.innerHTML =
            '<p>Unable to load transaction history.</p>';
        return;
    }

    if (!data || data.length === 0) {
        transactionList.innerHTML =
            '<p class="empty-transaction">No transactions yet.</p>';
        return;
    }

    transactionList.innerHTML = data.map(transaction => {
        const isTopUp = transaction.transaction_type === 'top_up_manual';

        const title = isTopUp
            ? 'Coin Top Up'
            : 'Posting Fee';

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
                    <small>${date}</small>
                </div>

                <div class="transaction-amount">
                    <strong class="${isTopUp ? 'amount-in' : 'amount-out'}">
                        ${sign}${Number(transaction.amount).toLocaleString('id-ID')}
                    </strong>
                    <small>Balance: ${Number(transaction.balance_after).toLocaleString('id-ID')}</small>
                </div>
            </article>
        `;
    }).join('');
}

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

// Initialize profile page
if (await checkUser()) {
    await loadProfile();
    await loadTransactions();
}
