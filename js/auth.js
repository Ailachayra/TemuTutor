import { authClient } from './neon-auth.js';

// =====================================
// REGISTER
// =====================================

const registerForm = document.getElementById('register-form');

if (registerForm) {
    registerForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        const fullName = document.getElementById('full-name').value.trim();
        const username = document.getElementById('username').value.trim();
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirm-password').value;

        const message = document.getElementById('register-message');
        const button = document.getElementById('register-button');

        message.textContent = '';
        message.style.color = 'red';

        if (password !== confirmPassword) {
            message.textContent = 'Password confirmation does not match.';
            return;
        }

        if (password.length < 8) {
            message.textContent = 'Password must be at least 8 characters.';
            return;
        }

        button.disabled = true;
        button.textContent = 'Registering...';

        try {
            const { data, error } = await authClient.signUp.email({
                email,
                password,
                name: fullName
            });

            if (error) throw error;

            // Save temporary information for profile creation later.
            sessionStorage.setItem('temututor_email', email);
            sessionStorage.setItem('temututor_full_name', fullName);
            sessionStorage.setItem('temututor_username', username);

            message.style.color = 'green';
            message.textContent =
                'Registration successful! Please check your email for the verification code.';

            setTimeout(() => {
                window.location.href =
                    `verification.html?email=${encodeURIComponent(email)}`;
            }, 1000);

        } catch (error) {
            console.error('Registration error:', error);

            message.style.color = 'red';
            message.textContent =
                error.message || 'Registration failed. Please try again.';

            button.disabled = false;
            button.textContent = 'Register';
        }
    });
}


// =====================================
// EMAIL VERIFICATION WITH OTP
// =====================================

const verificationPage = document.getElementById('verification-page');

if (verificationPage) {
    const params = new URLSearchParams(window.location.search);

    const email =
        params.get('email') ||
        sessionStorage.getItem('temututor_email');

    const message = document.getElementById('verification-message');
    const verifyButton = document.getElementById('verify-button');
    const resendButton = document.getElementById('resend-button');
    const otpInput = document.getElementById('otp-code');
    const emailDisplay = document.getElementById('email-display');

    if (emailDisplay) {
        emailDisplay.textContent = email || 'your registered email';
    }

    // Verify OTP
    verifyButton.addEventListener('click', async () => {
        const otp = otpInput.value.trim();

        if (!email) {
            message.style.color = 'red';
            message.textContent =
                'Email address not found. Please register again.';
            return;
        }

        if (!/^\d{6}$/.test(otp)) {
            message.style.color = 'red';
            message.textContent =
                'Please enter a valid 6-digit verification code.';
            return;
        }

        verifyButton.disabled = true;
        verifyButton.textContent = 'Verifying...';

        try {
            const { data, error } =
                await authClient.emailOtp.verifyEmail({
                    email,
                    otp
                });

            if (error) throw error;

            message.style.color = 'green';
            message.textContent =
                'Email verified successfully! Please log in.';

            sessionStorage.removeItem('temututor_email');

            setTimeout(() => {
                window.location.href = 'login.html';
            }, 1500);

        } catch (error) {
            console.error('Verification error:', error);

            message.style.color = 'red';
            message.textContent =
                error.message || 'Verification failed. Please try again.';

            verifyButton.disabled = false;
            verifyButton.textContent = 'Verify Account';
        }
    });

    // Resend OTP
    resendButton.addEventListener('click', async () => {
        if (!email) {
            message.style.color = 'red';
            message.textContent =
                'Email address not found. Please register again.';
            return;
        }

        resendButton.disabled = true;
        resendButton.textContent = 'Sending...';

        try {
            const { error } =
                await authClient.emailOtp.sendVerificationOtp({
                    email,
                    type: 'email-verification'
                });

            if (error) throw error;

            message.style.color = 'green';
            message.textContent =
                'A new verification code has been sent. Please check your inbox.';

        } catch (error) {
            console.error('Resend OTP error:', error);

            message.style.color = 'red';
            message.textContent =
                error.message || 'Could not resend verification code.';
        } finally {
            resendButton.disabled = false;
            resendButton.textContent = 'Resend Code';
        }
    });
}


// =====================================
// LOGIN
// =====================================

const loginForm = document.getElementById('login-form');

if (loginForm) {
    loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;

        const message = document.getElementById('login-message');
        const button = document.getElementById('login-button');

        message.textContent = '';
        message.style.color = 'red';

        button.disabled = true;
        button.textContent = 'Logging in...';

        try {
            const { data, error } = await authClient.signIn.email({
                email,
                password
            });

            if (error) throw error;

            if (!data?.user?.emailVerified) {
                await authClient.signOut();

                throw new Error('Please verify your email first.');
            }

            message.style.color = 'green';
            message.textContent =
                'Login successful! Welcome to TemuTutor.';

            setTimeout(() => {
                window.location.href = 'home.html';
            }, 1000);

        } catch (error) {
            console.error('Login error:', error);

            message.style.color = 'red';

            message.textContent =
                error.message || 'Login failed. Please try again.';

            button.disabled = false;
            button.textContent = 'Login';
        }
    });
}
