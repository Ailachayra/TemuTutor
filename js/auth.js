import { supabase } from './supabase.js';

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

        // Password validation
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

            // Destination after email confirmation
            const emailRedirectTo = new URL(
                'verification.html',
                window.location.href
            ).href;

            // Create account
            const { data, error } = await supabase.auth.signUp({
                email: email,
                password: password,

                options: {
                    emailRedirectTo: emailRedirectTo,

                    data: {
                        full_name: fullName,
                        username: username
                    }
                }
            });

            if (error) throw error;

            // Check duplicate account response
            if (data.user?.identities?.length === 0) {
                throw new Error(
                    'This email may already be registered. Try another email.'
                );
            }

            // Save email temporarily
            sessionStorage.setItem('temututor_email', email);

            message.style.color = 'green';
            message.textContent =
                'Registration successful! Please check your email.';

            // Go to verification information page
            setTimeout(() => {
                window.location.href =
                    `verification.html?email=${encodeURIComponent(email)}`;
            }, 1000);

        } catch (error) {

            console.error('Registration error:', error);

            message.style.color = 'red';
            message.textContent = error.message;

            button.disabled = false;
            button.textContent = 'Register';

        }

    });

}


// =====================================
// EMAIL VERIFICATION
// =====================================

const verificationPage = document.getElementById('verification-page');

if (verificationPage) {

    const params = new URLSearchParams(window.location.search);

    const email =
        params.get('email') ||
        sessionStorage.getItem('temututor_email');

    const message = document.getElementById('verification-message');
    const checkButton = document.getElementById('check-button');
    const resendButton = document.getElementById('resend-button');

    // Display email address
    const emailDisplay = document.getElementById('email-display');

    if (emailDisplay) {
        emailDisplay.textContent = email || 'your registered email';
    }

    // Check confirmation status
    async function checkVerification() {

        message.style.color = '#315b91';
        message.textContent = 'Checking your account...';

        checkButton.disabled = true;

        try {

            const { data, error } = await supabase.auth.getSession();

            if (error) throw error;

            const session = data.session;

            if (session?.user) {

                const { data: userData, error: userError } =
                    await supabase.auth.getUser();

                if (userError) throw userError;

                const user = userData.user;

                if (user?.email_confirmed_at || user?.confirmed_at) {

                    message.style.color = 'green';
                    message.textContent =
                        'Email verified successfully! Redirecting...';

                    sessionStorage.removeItem('temututor_email');

                    setTimeout(() => {
                        window.location.href = 'home.html';
                    }, 1500);

                    return;
                }
            }

            message.style.color = '#c17a16';
            message.textContent =
                'Your email is not confirmed yet. Please open the confirmation link in your inbox, then check again.';

        } catch (error) {

            console.error('Verification check error:', error);

            message.style.color = 'red';
            message.textContent = error.message;

        } finally {

            checkButton.disabled = false;
        }
    }


    // Check button
    checkButton.addEventListener('click', checkVerification);


    // Resend confirmation email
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

            const emailRedirectTo = new URL(
                'verification.html',
                window.location.href
            ).href;

            const { error } = await supabase.auth.resend({
                type: 'signup',
                email: email,
                options: {
                    emailRedirectTo: emailRedirectTo
                }
            });

            if (error) throw error;

            message.style.color = 'green';
            message.textContent =
                'Confirmation email sent. Please check your inbox.';

        } catch (error) {

            console.error('Resend error:', error);

            message.style.color = 'red';
            message.textContent = error.message;

        } finally {

            resendButton.disabled = false;
            resendButton.textContent = 'Resend Confirmation Email';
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

            const { data, error } =
                await supabase.auth.signInWithPassword({
                    email: email,
                    password: password
                });

            if (error) throw error;

            // Verify the authenticated user
            const { data: userData, error: userError } =
                await supabase.auth.getUser();

            if (userError) throw userError;

            if (!userData.user?.email_confirmed_at) {
                await supabase.auth.signOut();
                throw new Error('Please verify your email first.');
            }

            message.style.color = 'green';
            message.textContent = 'Login successful! Welcome to TemuTutor.';

            setTimeout(() => {
                window.location.href = 'home.html';
            }, 1000);

        } catch (error) {

            console.error('Login error:', error);

            message.style.color = 'red';

            if (error.message === 'Invalid login credentials') {
                message.textContent = 'Incorrect email or password.';
            } else {
                message.textContent = error.message;
            }

            button.disabled = false;
            button.textContent = 'Login';

        }

    });

}
