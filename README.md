# iFrame Authentication with Frontegg OIDC

Demonstrates OIDC authentication in iframe-embedded applications, working around X-Frame-Options restrictions.

## Quick Start

```bash
# 1. Start server (required for OAuth)
python3 server.py

# 2. Open in browser
http://localhost:8000

# 3. Configure Frontegg Portal (see Configuration section below)
```

## Configuration

1. **Edit `js/auth-config.js`:**
```javascript
clientId: 'YOUR_FRONTEGG_CLIENT_ID',
baseUrl: 'https://YOUR_DOMAIN.frontegg.com',
```

2. **Configure Frontegg Portal:**
   - Add `http://localhost:8000/` to **Allowed Origins**
     → Portal → [YOUR_ENVIRONMENT] → Keys & Domains → Domains tab
   - Add `http://localhost:8000/embedded-app.html` to **Redirect URLs**
     → Portal → [YOUR_ENVIRONMENT] → Authentication → Login method → Hosted login

## How It Works

1. **Launch** → Click button to open iframe
2. **Login** → Opens popup (avoids X-Frame-Options)
3. **Auth** → Complete Frontegg login in popup
4. **Success** → Popup shows user details, iframe updates
5. **Persist** → Session survives refresh, iframe auto-reopens

## Key Features

- **PKCE Security** - OAuth 2.0 with proof key
- **Popup Auth** - Bypasses iframe restrictions
- **State Sharing** - localStorage for cross-window tokens
- **Auto-Resume** - Remembers authenticated state

## Files

```
├── index.html         # Partner site
├── embedded-app.html  # Embedded app
├── server.py          # Local server
└── js/
    ├── auth-config.js # Frontegg config
    ├── embedded.js    # Auth logic
    └── main.js        # Parent window
```

## Troubleshooting

**"Not allowed to load local resource"**
→ Must use server: `python3 server.py`

**"Invalid state" error**
→ Clear localStorage: `localStorage.clear()`

**Popup blocked**
→ Allow popups for localhost:8000

**Not authenticated after refresh**
→ Tokens now in localStorage (fixed)

## Production Notes

- Replace demo token exchange with real API calls
- Use secure token storage (httpOnly cookies)
- Add CORS configuration
- Implement token refresh
- Validate postMessage origins