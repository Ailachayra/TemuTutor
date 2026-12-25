import { authClient } from './neon-auth.js';

// =====================================
// TEMUTUTOR - HOME PAGE
// =====================================

const welcomeText = document.getElementById('welcome-user');
const logoutButton = document.getElementById('logout-button');

async function loadHomePage() {
    try {
        const { data, error } = await authClient.getSession();

        if (error) throw error;

        const user = data?.user;

        if (!user) {
            if (welcomeText) {
                welcomeText.textContent = 'Guest';
            }

            if (logoutButton) {
                logoutButton.style.display = 'none';
            }

            return;
        }

        // Ambil nama pengguna dari Better Auth
        const fullName =
            user.name ||
            user.email ||
            'User';

        if (welcomeText) {
            welcomeText.textContent = fullName;
        }

        if (logoutButton) {
            logoutButton.style.display = 'inline-block';

            logoutButton.addEventListener('click', async () => {
                logoutButton.disabled = true;

                try {
                    const { error } = await authClient.signOut();

                    if (error) throw error;

                    window.location.href = 'login.html';
                } catch (error) {
                    console.error('Logout error:', error);
                    alert('Unable to logout. Please try again.');
                    logoutButton.disabled = false;
                }
            });
        }

    } catch (error) {
        console.error('Home authentication error:', error);

        if (welcomeText) {
            welcomeText.textContent = 'Guest';
        }

        if (logoutButton) {
            logoutButton.style.display = 'none';
        }
    }
}

loadHomePage();
