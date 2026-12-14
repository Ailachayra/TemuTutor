
// =====================================
// TEMUTUTOR - GUEST HOME PAGE
// =====================================

// Display guest welcome message
const welcomeText = document.getElementById('welcome-user');

if (welcomeText) {
    welcomeText.textContent = 'Guest';
}

// Hide logout button because guest is not logged in
const logoutButton = document.getElementById('logout-button');

if (logoutButton) {
    logoutButton.style.display = 'none';
}
