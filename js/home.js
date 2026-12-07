import { supabase } from './supabase.js';

// =====================================
// PROTECT HOME PAGE
// =====================================

async function protectHomePage() {

    try {

        // Check current authenticated user
        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user) {

            // Redirect unauthenticated users
            window.location.replace('login.html');
            return;

        }

        // Display user's name
        const welcomeText = document.getElementById('welcome-user');

        if (welcomeText) {

            const fullName =
                data.user.user_metadata?.full_name || 'Student';

            welcomeText.textContent = fullName;

        }

    } catch (error) {

        console.error('Authentication error:', error);

        window.location.replace('login.html');

    }

}


// Run protection
protectHomePage();


// =====================================
// LOGOUT
// =====================================

const logoutButton = document.getElementById('logout-button');

if (logoutButton) {

    logoutButton.addEventListener('click', async () => {

        logoutButton.disabled = true;
        logoutButton.textContent = 'Logging out...';

        try {

            const { error } = await supabase.auth.signOut();

            if (error) throw error;

            window.location.replace('login.html');

        } catch (error) {

            console.error('Logout error:', error);

            alert('Unable to logout. Please try again.');

            logoutButton.disabled = false;
            logoutButton.textContent = 'Logout';

        }

    });

}
