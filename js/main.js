document.addEventListener('DOMContentLoaded', () => {
    const launchAppBtn = document.getElementById('launchAppBtn');
    const closeAppBtn = document.getElementById('closeAppBtn');
    const embeddedContainer = document.getElementById('embeddedContainer');
    const embeddedApp = document.getElementById('embeddedApp');
    const appStatus = document.querySelector('.app-status');

    let isAppOpen = false;

    // Check if we should auto-open the embedded app (if user was authenticated)
    const checkAutoOpen = () => {
        // Check localStorage for auth tokens or saved app state
        const hasSession = localStorage.getItem('frontegg_access_token') ||
                          localStorage.getItem('frontegg_user_info');
        const wasAppOpen = localStorage.getItem('embedded_app_open') === 'true';

        if (hasSession || wasAppOpen) {
            // Auto-open the embedded app if there's an active session or it was previously open
            openEmbeddedApp();
        }
    };

    launchAppBtn.addEventListener('click', () => {
        if (!isAppOpen) {
            openEmbeddedApp();
        }
    });

    closeAppBtn.addEventListener('click', () => {
        closeEmbeddedApp();
    });

    function openEmbeddedApp() {
        embeddedApp.src = 'embedded-app.html';

        embeddedContainer.classList.remove('hidden');
        setTimeout(() => {
            embeddedContainer.classList.add('visible');
        }, 10);

        launchAppBtn.classList.add('active');
        launchAppBtn.innerHTML = `
            <svg class="icon spinning" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <polyline points="23 4 23 10 17 10"></polyline>
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            App Running
        `;

        appStatus.textContent = 'Embedded application is running in the iframe below';
        appStatus.classList.add('active');

        isAppOpen = true;

        // Remember that the app is open
        localStorage.setItem('embedded_app_open', 'true');

        embeddedContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function closeEmbeddedApp() {
        embeddedContainer.classList.remove('visible');

        setTimeout(() => {
            embeddedContainer.classList.add('hidden');
            embeddedApp.src = '';
        }, 300);

        launchAppBtn.classList.remove('active');
        launchAppBtn.innerHTML = `
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="9" y1="9" x2="15" y2="9"></line>
                <line x1="9" y1="15" x2="15" y2="15"></line>
            </svg>
            Launch Embedded App
        `;

        appStatus.textContent = 'Click the button above to launch the embedded application';
        appStatus.classList.remove('active');

        isAppOpen = false;

        // Clear the saved state
        localStorage.removeItem('embedded_app_open');
    }

    window.addEventListener('message', (event) => {
        console.log('Parent received message:', event.data);

        if (event.data.type === 'embedded-app-ready') {
            console.log('Embedded app is ready');
            if (event.data.authState) {
                appStatus.innerHTML = `
                    <span class="auth-indicator authenticated">✓ User Authenticated</span>
                    Embedded application is running with authenticated user
                `;
            }
        } else if (event.data.type === 'auth-redirect-needed') {
            // Handle authentication redirect request from iframe
            console.log('Authentication redirect requested:', event.data.authUrl);

            // Open in new window (popup)
            const authWindow = window.open(event.data.authUrl, 'frontegg-auth', 'width=500,height=700');

            // Don't show confusing message - the popup handles everything
        } else if (event.data.type === 'auth-status-changed') {
            // Update UI based on authentication status
            if (event.data.isAuthenticated) {
                appStatus.innerHTML = `
                    <span class="auth-indicator authenticated">✓ ${event.data.user.name} authenticated</span>
                    User ${event.data.user.email} is logged in
                `;
            } else {
                appStatus.innerHTML = `
                    <span class="auth-indicator">⚪ Not authenticated</span>
                    Embedded application is running without authentication
                `;
            }
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isAppOpen) {
            closeEmbeddedApp();
        }
    });

    // Check on page load if we should auto-open the embedded app
    checkAutoOpen();
});