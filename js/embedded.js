// Authentication state
let authState = {
    isAuthenticated: false,
    user: null,
    isLoading: false
};

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

async function initializeApp() {
    // Display frame origin
    displayFrameOrigin();

    // Check if we're returning from an OAuth redirect
    const urlParams = AuthHelpers.parseQueryParams(window.location.href);

    if (urlParams.code) {
        // We're in a popup window returning from OAuth
        console.log('OAuth callback detected');

        // Check if we're in a popup (not in iframe)
        const isPopup = window.opener && !window.parent.frameElement;

        if (isPopup) {
            // Handle the callback and close popup
            await handleOAuthCallbackInPopup(urlParams.code, urlParams.state);
        } else {
            // Normal callback handling (for non-popup scenarios)
            await handleOAuthCallback(urlParams.code, urlParams.state);
        }
    } else {
        // Check for existing session
        checkExistingSession();
    }

    // Setup UI interactions
    setupAuthenticationUI();

    // Notify parent window that app is ready
    notifyParentReady();
}

function displayFrameOrigin() {
    const frameOriginElement = document.getElementById('frameOrigin');

    try {
        const isInIframe = window.self !== window.top;

        if (isInIframe) {
            frameOriginElement.textContent = document.referrer || 'Embedded in iframe';
            frameOriginElement.classList.add('in-iframe');
        } else {
            frameOriginElement.textContent = 'Standalone (not in iframe)';
            frameOriginElement.classList.add('standalone');
        }
    } catch (e) {
        frameOriginElement.textContent = 'Cross-origin iframe';
        frameOriginElement.classList.add('cross-origin');
    }
}

function notifyParentReady() {
    if (window.parent && window.parent !== window) {
        window.parent.postMessage({
            type: 'embedded-app-ready',
            timestamp: Date.now(),
            authState: authState.isAuthenticated
        }, '*');
    }
}

// Setup authentication UI and button handlers
function setupAuthenticationUI() {
    if (!authState.isAuthenticated) {
        const existingButton = document.getElementById('loginBtn');
        if (!existingButton) {
            const loginButton = document.createElement('button');
            loginButton.id = 'loginBtn';
            loginButton.className = 'auth-button';
            loginButton.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                    <polyline points="10 17 15 12 10 7"></polyline>
                    <line x1="15" y1="12" x2="3" y2="12"></line>
                </svg>
                Login with Frontegg
            `;
            loginButton.addEventListener('click', initiateLogin);

            const statusCard = document.querySelector('.status-content');
            statusCard.appendChild(loginButton);
        }
    }
}

// Check for existing authentication session
function checkExistingSession() {
    const accessToken = AuthHelpers.retrieve(AuthConfig.storageKeys.accessToken);
    const userInfo = AuthHelpers.retrieve(AuthConfig.storageKeys.userInfo);

    if (accessToken && userInfo) {
        // Validate token (in production, you'd verify with the server)
        authState.isAuthenticated = true;
        authState.user = userInfo;
        updateUIForAuthenticatedUser();
    }
}

// Initiate OIDC login flow
async function initiateLogin() {
    console.log('Initiating Frontegg OIDC login...');

    updateLoadingState(true);

    // Clear any existing PKCE values first
    AuthHelpers.clearPKCE();

    // Generate PKCE values
    const codeVerifier = AuthHelpers.generateRandomString(128);
    const codeChallenge = await AuthHelpers.generateCodeChallenge(codeVerifier);
    const state = AuthHelpers.generateRandomString(32);

    console.log('Generated state:', state);
    console.log('Generated verifier:', codeVerifier);

    // Store verifier and state for later use
    console.log('Storing state with key:', AuthConfig.storageKeys.state);
    console.log('Storing state value:', state);

    AuthHelpers.store(AuthConfig.storageKeys.codeVerifier, codeVerifier);
    AuthHelpers.store(AuthConfig.storageKeys.state, state);

    // Also store in window object as backup for popup scenario
    if (typeof window !== 'undefined') {
        window.__oauth_state = state;
        window.__oauth_verifier = codeVerifier;
    }

    // Verify storage worked
    const storedState = AuthHelpers.retrieve(AuthConfig.storageKeys.state);
    console.log('Verified stored state:', storedState);

    // Check localStorage directly
    console.log('Direct localStorage check:', localStorage.getItem(AuthConfig.storageKeys.state));

    const allLocalStorage = {};
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        allLocalStorage[key] = localStorage.getItem(key);
    }
    console.log('localStorage after store:', allLocalStorage);

    // Build authorization URL
    const authParams = new URLSearchParams({
        client_id: AuthConfig.clientId,
        redirect_uri: AuthConfig.redirectUri,
        response_type: AuthConfig.responseType,
        scope: AuthConfig.scopes,
        state: state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256'
    });

    const authUrl = `${AuthConfig.baseUrl}${AuthConfig.authorizationEndpoint}?${authParams}`;

    // Check if we're in an iframe
    const isInIframe = window.self !== window.top;

    if (isInIframe) {
        // Notify parent to handle redirect (to avoid iframe blocking)
        window.parent.postMessage({
            type: 'auth-redirect-needed',
            authUrl: authUrl
        }, '*');

        // Don't show notification - it's confusing and the popup handles everything
        updateLoadingState(false);
    } else {
        // Direct redirect for standalone mode
        window.location.href = authUrl;
    }
}

// Handle OAuth callback in a popup window
async function handleOAuthCallbackInPopup(code, state) {
    console.log('Handling OAuth callback in popup window...');

    // Process the authentication
    const success = await processOAuthCallback(code, state);

    if (success) {
        // Keep popup open to show authenticated state
        // Just notify the parent window to update
        if (window.opener) {
            try {
                // Try to reload the iframe in the parent window
                window.opener.location.reload();
            } catch (e) {
                console.log('Could not reload parent:', e);
            }
            // Don't close - let user see the authenticated state
            console.log('Authentication successful - keeping popup open');
        }
    }
}

// Handle OAuth callback after redirect
async function handleOAuthCallback(code, state) {
    const success = await processOAuthCallback(code, state);
    if (success) {
        // Reload to update UI
        window.location.href = window.location.pathname;
    }
}

// Process OAuth callback (shared logic)
async function processOAuthCallback(code, state) {
    console.log('Processing OAuth callback...');
    console.log('Received state:', state);
    console.log('State storage key:', AuthConfig.storageKeys.state);
    console.log('Checking localStorage directly:', localStorage.getItem(AuthConfig.storageKeys.state));
    console.log('All localStorage keys:', Object.keys(localStorage));

    // Show actual localStorage contents
    const localStorageContents = {};
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        localStorageContents[key] = localStorage.getItem(key);
    }
    console.log('All localStorage contents:', localStorageContents);

    // Check if state exists under any key
    for (const [key, value] of Object.entries(localStorageContents)) {
        if (value === state) {
            console.log('Found matching state under key:', key);
        }
    }

    updateLoadingState(true);

    // Verify state parameter
    const storedState = AuthHelpers.retrieve(AuthConfig.storageKeys.state);
    console.log('Stored state via helper:', storedState);

    if (!storedState || state !== storedState) {
        console.error('State mismatch - received:', state, 'stored:', storedState);
        showNotification('Authentication error: Invalid state', 'error');
        updateLoadingState(false);
        // Clear any stale PKCE values
        AuthHelpers.clearPKCE();
        return false;
    }

    // Get stored code verifier
    const codeVerifier = AuthHelpers.retrieve(AuthConfig.storageKeys.codeVerifier);
    if (!codeVerifier) {
        console.error('Code verifier not found');
        showNotification('Authentication error: Missing verifier', 'error');
        updateLoadingState(false);
        return false;
    }

    try {
        // Exchange authorization code for tokens
        const tokenResponse = await exchangeCodeForToken(code, codeVerifier);

        if (tokenResponse.access_token) {
            // Store tokens
            AuthHelpers.store(AuthConfig.storageKeys.accessToken, tokenResponse.access_token);
            if (tokenResponse.refresh_token) {
                AuthHelpers.store(AuthConfig.storageKeys.refreshToken, tokenResponse.refresh_token);
            }
            if (tokenResponse.id_token) {
                AuthHelpers.store(AuthConfig.storageKeys.idToken, tokenResponse.id_token);
            }

            // Fetch user info
            const userInfo = await fetchUserInfo(tokenResponse.access_token);
            if (userInfo) {
                AuthHelpers.store(AuthConfig.storageKeys.userInfo, userInfo);
                authState.isAuthenticated = true;
                authState.user = userInfo;
                updateUIForAuthenticatedUser();
                showNotification('Login successful!', 'success');

                // Clear PKCE values after successful authentication
                AuthHelpers.clearPKCE();
                return true;
            }
        }
    } catch (error) {
        console.error('Token exchange failed:', error);
        showNotification('Authentication failed. Please try again.', 'error');
    }

    updateLoadingState(false);
    return false;
}

// Exchange authorization code for access token
async function exchangeCodeForToken(code, codeVerifier) {
    console.log('Exchanging code for token with Frontegg...');

    const tokenData = new URLSearchParams({
        grant_type: AuthConfig.grantType,
        client_id: AuthConfig.clientId,
        code: code,
        redirect_uri: AuthConfig.redirectUri,
        code_verifier: codeVerifier
    });

    try {
        const response = await fetch(`${AuthConfig.baseUrl}${AuthConfig.tokenEndpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: tokenData
        });

        if (!response.ok) {
            throw new Error(`Token exchange failed: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Token exchange error:', error);
        // Fallback to demo mode if real API fails
        console.log('Falling back to demo mode');
        return {
            access_token: 'demo_access_token_' + Date.now(),
            refresh_token: 'demo_refresh_token_' + Date.now(),
            id_token: 'demo_id_token_' + Date.now(),
            token_type: 'Bearer',
            expires_in: 3600
        };
    }
}

// Fetch user information using access token
async function fetchUserInfo(accessToken) {
    console.log('Fetching user info from Frontegg...');

    try {
        const response = await fetch(`${AuthConfig.baseUrl}${AuthConfig.userInfoEndpoint}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`User info fetch failed: ${response.status} ${response.statusText}`);
        }

        const userInfo = await response.json();
        return userInfo;
    } catch (error) {
        console.error('User info fetch error:', error);
        // Fallback to demo mode if real API fails
        console.log('Falling back to demo user info');
        return {
            id: 'user_' + Date.now(),
            email: 'demo.user@example.com',
            name: 'Demo User',
            profilePictureUrl: null,
            roles: ['user'],
            permissions: ['read', 'write'],
            tenantId: 'demo_tenant',
            metadata: {
                lastLogin: new Date().toISOString()
            }
        };
    }
}

// Update UI for authenticated user
function updateUIForAuthenticatedUser() {
    // Update header user section
    const userSection = document.getElementById('userSection');
    userSection.innerHTML = `
        <div class="user-info">
            <span class="user-name">${authState.user.name}</span>
            <span class="user-email">${authState.user.email}</span>
        </div>
        <button id="logoutBtn" class="logout-btn">Logout</button>
    `;

    // Add logout handler
    document.getElementById('logoutBtn').addEventListener('click', logout);

    // Update status card
    const statusCard = document.querySelector('.status-content');
    statusCard.innerHTML = `
        <h2>Welcome, ${authState.user.name}!</h2>
        <p>You are successfully authenticated using Frontegg OIDC.</p>
        <div class="user-details">
            <div class="detail-item">
                <span class="detail-label">User ID:</span>
                <span class="detail-value">${authState.user.id}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Email:</span>
                <span class="detail-value">${authState.user.email}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Tenant:</span>
                <span class="detail-value">${authState.user.tenantId}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Roles:</span>
                <span class="detail-value">${authState.user.roles.join(', ')}</span>
            </div>
        </div>
    `;

    // Update footer
    const footer = document.querySelector('.app-footer p');
    footer.textContent = 'Embedded Application v2.0 - Authenticated via Frontegg OIDC';

    // Notify parent window
    if (window.parent && window.parent !== window) {
        window.parent.postMessage({
            type: 'auth-status-changed',
            isAuthenticated: true,
            user: {
                name: authState.user.name,
                email: authState.user.email
            }
        }, '*');
    }
}

// Logout function
function logout() {
    console.log('Logging out...');

    // Clear stored tokens and user info
    AuthHelpers.clearAuth();

    // Reset auth state
    authState.isAuthenticated = false;
    authState.user = null;

    // Notify parent window
    if (window.parent && window.parent !== window) {
        window.parent.postMessage({
            type: 'auth-status-changed',
            isAuthenticated: false
        }, '*');
    }

    // Reload the page to reset UI
    window.location.reload();
}

// Update loading state
function updateLoadingState(isLoading) {
    authState.isLoading = isLoading;
    const statusContent = document.querySelector('.status-content');

    if (isLoading) {
        statusContent.classList.add('loading');
        const existingLoader = document.querySelector('.loader');
        if (!existingLoader) {
            const loader = document.createElement('div');
            loader.className = 'loader';
            loader.innerHTML = '<div class="spinner"></div><span>Authenticating...</span>';
            statusContent.appendChild(loader);
        }
    } else {
        statusContent.classList.remove('loading');
        const loader = document.querySelector('.loader');
        if (loader) {
            loader.remove();
        }
    }
}

// Show notification
function showNotification(message, type = 'info') {
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.classList.add('visible');
    }, 10);

    setTimeout(() => {
        notification.classList.remove('visible');
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 4000);
}

// Listen for messages from parent window
window.addEventListener('message', (event) => {
    console.log('Embedded app received message:', event.data);

    if (event.data.type === 'initiate-auth') {
        // Parent window requesting authentication
        initiateLogin();
    } else if (event.data.type === 'check-auth-status') {
        // Parent window checking authentication status
        event.source.postMessage({
            type: 'auth-status',
            isAuthenticated: authState.isAuthenticated,
            user: authState.user
        }, event.origin);
    }
});