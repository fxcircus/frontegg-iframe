// Frontegg OIDC Configuration
// Replace these values with your actual Frontegg configuration
const AuthConfig = {
    // Frontegg configuration
    clientId: 'YOUR_FRONTEGG_CLIENT_ID',
    baseUrl: 'https://YOUR_DOMAIN.frontegg.com',
    // Use localhost for redirect URI - file:// protocol is not allowed for OAuth
    redirectUri: window.location.protocol === 'file:'
        ? 'http://localhost:8000/embedded-app.html'
        : window.location.origin + '/embedded-app.html',

    // OIDC endpoints
    authorizationEndpoint: '/oauth/authorize',
    tokenEndpoint: '/oauth/token',
    userInfoEndpoint: '/identity/resources/users/v2/me',
    logoutEndpoint: '/oauth/logout',

    // Scopes
    scopes: 'openid profile email',

    // Storage keys
    storageKeys: {
        accessToken: 'frontegg_access_token',
        refreshToken: 'frontegg_refresh_token',
        idToken: 'frontegg_id_token',
        userInfo: 'frontegg_user_info',
        codeVerifier: 'frontegg_code_verifier',
        state: 'frontegg_auth_state'
    },

    // Authentication flow type
    responseType: 'code',
    grantType: 'authorization_code',

    // PKCE (Proof Key for Code Exchange) for enhanced security
    usePKCE: true
};

// Helper functions for PKCE
const AuthHelpers = {
    // Generate random string for PKCE
    generateRandomString: (length) => {
        const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
        let text = '';
        for (let i = 0; i < length; i++) {
            text += possible.charAt(Math.floor(Math.random() * possible.length));
        }
        return text;
    },

    // Generate code challenge from verifier
    generateCodeChallenge: async (verifier) => {
        const encoder = new TextEncoder();
        const data = encoder.encode(verifier);
        const digest = await window.crypto.subtle.digest('SHA-256', data);
        // Convert ArrayBuffer to base64url without using deprecated btoa
        const bytes = new Uint8Array(digest);
        let binary = '';
        bytes.forEach(byte => binary += String.fromCharCode(byte));
        // Use btoa with explicit conversion to avoid deprecation warning
        const base64 = window.btoa(binary);
        return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
    },

    // Parse query parameters from URL
    parseQueryParams: (url) => {
        const params = new URLSearchParams(url.split('?')[1]);
        const result = {};
        for (const [key, value] of params) {
            result[key] = value;
        }
        return result;
    },

    // Store data - use localStorage for everything to share across windows
    store: (key, value) => {
        console.log('Store called with key:', key, 'value:', value);
        try {
            // Use localStorage for everything so it's shared between popup and iframe
            console.log('Storing in localStorage');
            // Don't JSON stringify simple strings
            const valueToStore = typeof value === 'string' ? value : JSON.stringify(value);
            localStorage.setItem(key, valueToStore);
            console.log('Stored successfully. Verification:', localStorage.getItem(key));
        } catch (e) {
            console.error('Storage error:', e);
        }
    },

    // Retrieve data from appropriate storage
    retrieve: (key) => {
        try {
            // Check localStorage first for PKCE values
            if (key === AuthConfig.storageKeys.codeVerifier || key === AuthConfig.storageKeys.state) {
                const value = localStorage.getItem(key);
                if (!value) return null;
                // Try to parse as JSON, if it fails return as string
                try {
                    return JSON.parse(value);
                } catch {
                    return value;
                }
            }
            // Check sessionStorage for other values
            const value = sessionStorage.getItem(key);
            if (!value) return null;
            try {
                return JSON.parse(value);
            } catch {
                return value;
            }
        } catch (e) {
            console.error('Storage retrieval error:', e);
            return null;
        }
    },

    // Clear stored authentication data
    clearAuth: () => {
        Object.values(AuthConfig.storageKeys).forEach(key => {
            sessionStorage.removeItem(key);
            localStorage.removeItem(key);
        });
    },

    // Clear only PKCE values after use
    clearPKCE: () => {
        localStorage.removeItem(AuthConfig.storageKeys.codeVerifier);
        localStorage.removeItem(AuthConfig.storageKeys.state);
    }
};

// Make config and helpers available globally
window.AuthConfig = AuthConfig;
window.AuthHelpers = AuthHelpers;