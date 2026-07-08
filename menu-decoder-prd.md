# Menu Decoder — Product Requirements Document

## 1. Product Overview

**Menu Decoder** is a mobile-first Progressive Web App (PWA) that helps users navigate unfamiliar restaurant menus. Users can photograph a menu, get a structured breakdown of dishes with cross-cuisine similarity explanations and food visuals, or ask freeform questions about any dish or ingredient. The interface mimics Apple's iMessage — chat bubbles, a bottom input bar, and a half-page detail sheet on tap.

### Goals
- Make unfamiliar menus approachable by anchoring dishes to things the user already knows
- Provide a realistic food image (real photo or AI-generated fallback) for every dish
- Allow freeform dish/ingredient queries without needing a photo
- Keep Claude API costs low through caching, rate limiting, and input guardrails
- Distribute to a small group of friends (~5–20 users) without an App Store or developer account

### Non-Goals (v1)
- No saved dishes or favorites
- No persistent chat history between sessions
- No push notifications
- No multi-language UI (English only, but non-English menus are translated)
- No calorie counts, allergen info, or nutritional data
- No Android-specific optimizations (PWA works on Android but is not the target)

---

## 2. Users

- **Primary:** The app owner (Neil) and up to ~20 invited friends
- **Access:** Invite-only via Google Auth (allowlist by email or domain if needed)
- **Device:** iPhone, Safari browser, "Add to Home Screen" PWA install
- **Concurrency:** Low — users are unlikely to be active simultaneously

---

## 3. Distribution

### PWA via "Add to Home Screen"
No App Store, no Apple Developer account ($99/yr) required.

**Flow for new users:**
1. Neil sends friends a URL (e.g., `menu-decoder.vercel.app`)
2. Friend opens the URL in **Safari on iPhone** (must be Safari, not Chrome)
3. Taps the Share icon → **"Add to Home Screen"**
4. App installs with its own icon, opens full-screen with no browser chrome
5. On first launch, Google Sign-In authenticates the user

**PWA requirements to implement:**
- `manifest.json` with `display: standalone`, app name, icons (192px, 512px), theme color
- `apple-mobile-web-app-capable` and `apple-mobile-web-app-status-bar-style` meta tags
- Service worker for offline shell (basic — no offline AI features)
- Safe area CSS insets for iPhone notch and home indicator (`env(safe-area-inset-*)`)

---

## 4. Features

### 4.1 Menu Photo Analysis
- User taps the camera icon in the input bar
- iOS native action sheet appears: **Take Photo**, **Choose from Photo Library**, **Browse Files**
- Implemented via `<input type="file" accept="image/*">` — triggers the native iOS picker automatically in Safari
- Photo appears as a right-side user bubble
- Typing indicator appears while processing
- Claude analyzes the photo, translates any non-English text to English, and returns a structured list of dishes
- Each dish renders as a left-side AI bubble containing a **dish card**

**Dish card contains:**
- Dish name (translated to English if needed)
- One-line cross-cuisine similarity: *"If you like Thai green curry, you'll enjoy this"*
- Flavor profile tags (e.g., savory, spicy, umami)
- Food thumbnail image (real photo or AI-generated fallback)
- Tap → opens half-page detail sheet

**If photo is blurry or not a menu:**
- Claude detects this and returns an error response
- App shows a friendly bubble: *"That doesn't look like a menu — want to try a clearer photo?"*
- Retake prompt appears

**Multi-page menus:**
- Users send one photo at a time (one section of the menu they're confused about)
- No multi-image upload for a single query

### 4.2 Freeform Dish / Ingredient Search
- User types a question in the text input (e.g., *"what is miso?"* or *"describe pad kra pao"*)
- Appears as a right-side text bubble
- Claude returns a description + similar dishes
- Response renders as a left-side bubble with an image thumbnail
- Tap → half-page detail sheet

### 4.3 Half-Page Detail Sheet
- Triggered by tapping any dish card
- Slides up from the bottom (Apple Maps / Spotify style)
- Contains:
  - Full dish name
  - Full-size food image (real photo or AI-generated)
  - 2–3 sentence description
  - Cross-cuisine similarity examples (2–3 dishes from other cuisines)
  - Flavor profile tags
- Dismiss by swiping down or tapping outside

### 4.4 Dark / Light Mode
- Automatically follows iOS system setting via CSS `prefers-color-scheme` media query
- No manual toggle in-app (system setting controls it)
- All colors defined as CSS variables with two theme variants

---

## 5. User Flow

```
Open app (PWA, full-screen)
  └── If not logged in → Google Sign-In sheet
  └── If logged in → Chat screen

Chat screen
  ├── [Empty state] "Take a photo of a menu or ask about a dish to get started"
  │
  ├── [Camera icon tap]
  │     └── Native iOS picker: Take Photo / Photo Library / Browse Files
  │     └── Selected image → right-side user bubble (preview thumbnail)
  │     └── Typing indicator (left side, animated dots)
  │     └── [Guardrail checks run — see Section 8]
  │     └── Claude API call with image + system prompt
  │     └── Response → left-side AI bubble with dish cards
  │     └── [Tap dish card] → half-page detail sheet slides up
  │
  ├── [Text input]
  │     └── User types dish/ingredient query (max 300 chars)
  │     └── Right-side text bubble
  │     └── Typing indicator
  │     └── [Guardrail checks run]
  │     └── Claude API call (text only)
  │     └── Response → left-side AI bubble with dish card
  │     └── [Tap] → half-page detail sheet
  │
  └── Session ends when app is closed — no history persisted
```

---

## 6. UI / UX Design

### Layout
- **Full-screen PWA** — no browser chrome
- **Chat area:** Scrollable, takes full height minus the input bar
- **Input bar:** Fixed to bottom, above iPhone home indicator. Contains:
  - Camera icon (left) — opens image picker
  - Text input field (center) — placeholder: *"Ask about a dish or ingredient..."*
  - Send button (right) — disabled when input is empty
- **Half-page detail sheet:** Overlays bottom 55% of screen, rounded top corners, drag handle at top

### iMessage-Style Bubbles
- **Right bubbles (user):** Blue background, right-aligned, rounded corners (sharp bottom-right)
- **Left bubbles (AI):** Gray background (light mode) / dark gray (dark mode), left-aligned, rounded corners (sharp bottom-left)
- **Typing indicator:** Three animated dots in a left bubble while processing
- **Dish cards inside AI bubbles:** White card with slight shadow, image thumbnail left, text right, full-width inside the bubble

### Color Tokens

```css
/* Light mode */
--bg-primary: #FFFFFF
--bg-secondary: #F2F2F7        /* iOS system grouped background */
--bubble-user: #007AFF         /* iOS blue */
--bubble-user-text: #FFFFFF
--bubble-ai: #E5E5EA
--bubble-ai-text: #000000
--input-bar-bg: #F2F2F7
--text-primary: #000000
--text-secondary: #6C6C70
--sheet-bg: #FFFFFF
--tag-bg: #E5E5EA
--tag-text: #3C3C43

/* Dark mode */
--bg-primary: #000000
--bg-secondary: #1C1C1E
--bubble-user: #0A84FF         /* iOS blue dark */
--bubble-user-text: #FFFFFF
--bubble-ai: #2C2C2E
--bubble-ai-text: #FFFFFF
--input-bar-bg: #1C1C1E
--text-primary: #FFFFFF
--text-secondary: #98989D
--sheet-bg: #1C1C1E
--tag-bg: #3A3A3C
--tag-text: #EBEBF5
```

### Typography
- System font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif`
- Bubble body: 16px / 1.4 line-height
- Dish name in card: 15px semibold
- Similarity text: 13px, secondary color
- Tags: 12px, pill shape

### Animations
- Bubbles fade + slide up on appear (150ms ease-out)
- Detail sheet slides up (300ms spring)
- Typing indicator: standard three-dot pulse

### Safe Areas
All interactive elements respect `env(safe-area-inset-bottom)` and `env(safe-area-inset-top)` for iPhone notch and home indicator.

---

## 7. Tech Stack

### Frontend
| Layer | Choice | Reason |
|---|---|---|
| Framework | **Next.js 14 (App Router)** | React-based, PWA-ready, deploys to Vercel free tier, API routes built-in |
| Styling | **Tailwind CSS** | Utility-first, easy dark mode via `dark:` classes + `prefers-color-scheme` |
| PWA | **next-pwa** | Wraps Next.js with service worker + manifest generation |
| Auth UI | **Firebase Auth JS SDK** | Google Sign-In, handles token management |
| Image picker | **Native `<input type="file">`** | Safari on iOS triggers native action sheet automatically |
| State | **React `useState` / `useReducer`** | No external state library needed at this scale |

### Backend
| Layer | Choice | Reason |
|---|---|---|
| API routes | **Next.js API Routes** (serverless) | Same repo, deploys with frontend on Vercel, no separate server |
| Auth verification | **Firebase Admin SDK** | Verify Google ID tokens server-side on every request |

### Data & Cache
| Layer | Choice | Reason |
|---|---|---|
| User data / rate limits | **Firebase Firestore** | Real-time, easy Google Auth integration, generous free tier |
| Response cache | **Upstash Redis** | Serverless Redis, cache Claude + image search results, free tier |
| Image storage | **Cloudflare R2** | Store generated food images, 10GB free/month, zero egress fees |

### AI & External APIs
| Service | Provider | Usage |
|---|---|---|
| Vision + text AI | **Anthropic Claude API** (`claude-sonnet-4-6`) | Menu parsing, dish descriptions, similarity mapping |
| Topic classifier | **HuggingFace Inference API** | Zero-shot food topic guardrail before hitting Claude |
| Real food photos | **Google Custom Search API** | Image search with `searchType=image`, filter by food |
| AI image fallback | **HuggingFace Inference API** (`stabilityai/stable-diffusion-xl-base-1.0`) | Generate realistic food photo when no real photo found |

### Deployment
| Layer | Choice |
|---|---|
| Hosting | **Vercel** (free tier) |
| Domain | Vercel default subdomain (e.g. `menu-decoder.vercel.app`) or custom domain |
| Env vars | Stored in Vercel environment variables (never in code) |

---

## 8. API Design

All routes are Next.js API routes under `/api/`. Every route requires a valid Firebase ID token in the `Authorization: Bearer <token>` header. Server validates the token before doing anything else.

### `POST /api/analyze-menu`
Accepts a menu image, runs guardrails, calls Claude, returns dish list.

**Request:**
```json
{
  "image": "<base64 string>",
  "mimeType": "image/jpeg"
}
```

**Pre-flight checks (in order):**
1. Verify Firebase auth token
2. Check user daily rate limit (Firestore) — reject if ≥ 15 calls today
3. Compress image server-side to max 1MB before sending to Claude
4. Check Upstash Redis cache — unlikely to hit for menu images, skip cache here

**Claude system prompt:**
```
You are a menu assistant. The user has sent a photo of a restaurant menu.
Your job is to:
1. Identify individual dishes visible in the photo
2. If any text is not in English, translate it
3. For each dish, provide a cross-cuisine similarity ("If you like X, you'll enjoy this")
4. Return ONLY valid JSON in the exact schema below. No extra text.
If the image is not a menu or is too blurry to read, return: {"error": "not_a_menu"}

Schema:
{
  "dishes": [
    {
      "name": "string (English)",
      "original_name": "string (original language, omit if already English)",
      "description": "string (2 sentences max)",
      "similar_to": ["dish from another cuisine", "dish from another cuisine"],
      "flavor_tags": ["savory", "spicy", etc]
    }
  ]
}
```

**Claude call parameters:**
- Model: `claude-sonnet-4-6`
- Max tokens: `800`
- Temperature: `0`

**Response (200):**
```json
{
  "dishes": [
    {
      "name": "Pad See Ew",
      "original_name": null,
      "description": "Stir-fried wide rice noodles with egg, Chinese broccoli, and soy sauce.",
      "similar_to": ["Italian pasta carbonara", "Chinese lo mein"],
      "flavor_tags": ["savory", "slightly sweet", "umami"],
      "image_url": "https://..."
    }
  ]
}
```

Image URL is resolved server-side (Google Custom Search → R2 cache → HuggingFace fallback) before returning.

---

### `POST /api/ask-dish`
Accepts a freeform text query about a dish or ingredient.

**Request:**
```json
{
  "query": "what is miso?"
}
```

**Pre-flight checks:**
1. Verify Firebase auth token
2. Check user daily rate limit
3. Enforce max 300 character input — reject if longer
4. Run HuggingFace topic classifier — reject if not food-related
5. Check Upstash Redis cache by normalized query string — return cached response if found

**Claude system prompt:**
```
You are a food encyclopedia assistant. Answer questions about dishes and ingredients only.
If the question is not about food, respond: {"error": "not_food_related"}
Return ONLY valid JSON. No extra text.

Schema:
{
  "name": "string",
  "description": "string (3 sentences max)",
  "similar_to": ["dish 1", "dish 2"],
  "flavor_tags": ["tag1", "tag2"]
}
```

**Claude call parameters:**
- Model: `claude-sonnet-4-6`
- Max tokens: `400`
- Temperature: `0`

**Cache:** Store result in Upstash Redis with key `dish:<normalized_query>`, TTL 30 days.

---

### `GET /api/food-image?dish=<name>`
Resolves a food image for a given dish name. Returns a URL.

**Flow:**
1. Check R2 cache: `images/<normalized_dish_name>.jpg` — return if exists
2. Call Google Custom Search API with query `"<dish name> food photo"`, `searchType=image`
3. If result found: fetch image, store in R2, return URL
4. If no result: call HuggingFace SDXL with prompt `"realistic food photography of <dish name>, professional, well-lit, on a plate"`, store result in R2, return URL

**Cache TTL:** Permanent in R2 (image doesn't change)

---

### `GET /api/rate-limit-status`
Returns current user's daily call count and limit. Used by frontend to show a subtle indicator.

---

## 9. Data Models

### Firestore: `users/{uid}`
```json
{
  "uid": "string",
  "email": "string",
  "display_name": "string",
  "photo_url": "string",
  "created_at": "timestamp",
  "daily_calls": {
    "count": 0,
    "reset_date": "2026-06-26"
  }
}
```

Rate limit check: if `reset_date` != today, reset `count` to 0. If `count >= 15`, reject request.

### Upstash Redis Keys
| Key pattern | Value | TTL |
|---|---|---|
| `dish:<normalized_query>` | JSON response string | 30 days |
| `rate:<uid>:<date>` | integer call count | 25 hours |

### Cloudflare R2
| Path | Contents |
|---|---|
| `images/<normalized_dish_name>.jpg` | Cached food image |

---

## 10. Security

### Authentication
- Every API route validates Firebase ID token server-side before any processing
- Token passed as `Authorization: Bearer <token>` header
- Firebase Admin SDK used for verification (`admin.auth().verifyIdToken(token)`)
- No unauthenticated routes

### API Key Protection
- All API keys (Anthropic, HuggingFace, Google, Firebase Admin) stored as Vercel environment variables
- Never exposed to the client — all AI calls go through Next.js API routes
- Client only holds a Firebase ID token (short-lived, auto-refreshed)

### Input Sanitization
- Text input: max 300 characters enforced both client-side and server-side
- Images: MIME type validated server-side (`image/jpeg`, `image/png`, `image/webp` only), size compressed to ≤ 1MB
- No user input is ever interpolated directly into Claude prompts — queries are passed as user-turn content with a strict system prompt

### Rate Limiting
- **15 Claude API calls per user per day** (counted across both menu analysis and dish queries)
- Enforced server-side in Firestore before calling any external API
- Image lookups (`/api/food-image`) are **not** counted against the rate limit since they hit R2 cache first and HuggingFace (not Claude) as fallback

### Topic Guardrail
- Before every Claude call, the user's text (or OCR'd menu content description) is passed to HuggingFace zero-shot classifier
- Candidate labels: `["food and cuisine", "unrelated topic"]`
- If confidence for "food and cuisine" < 0.6, reject with a friendly message: *"I can only help with food and menu questions!"*
- This prevents off-topic or adversarial prompts from consuming Claude tokens

### Prompt Injection Defense
- System prompt instructs Claude to return only valid JSON
- Response is parsed as JSON server-side — if parsing fails, it's discarded and an error is returned
- User content never modifies the system prompt (separate API parameter)

---

## 11. Environment Variables

```
# Anthropic
ANTHROPIC_API_KEY=

# HuggingFace
HUGGINGFACE_API_KEY=

# Google Custom Search
GOOGLE_CUSTOM_SEARCH_API_KEY=
GOOGLE_CUSTOM_SEARCH_ENGINE_ID=

# Firebase Admin (server)
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=

# Firebase Client (public — safe to expose)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=

# Upstash Redis
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Cloudflare R2
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_PUBLIC_URL=
```

---

## 12. Project Structure

```
menu-decoder/
├── app/
│   ├── layout.tsx              # Root layout, PWA meta tags, theme provider
│   ├── page.tsx                # Main chat screen
│   ├── api/
│   │   ├── analyze-menu/
│   │   │   └── route.ts        # POST — menu photo analysis
│   │   ├── ask-dish/
│   │   │   └── route.ts        # POST — freeform text query
│   │   ├── food-image/
│   │   │   └── route.ts        # GET — image resolver
│   │   └── rate-limit-status/
│   │       └── route.ts        # GET — rate limit info
│   └── globals.css             # CSS variables, dark/light themes
├── components/
│   ├── ChatScreen.tsx          # Main chat container, message list
│   ├── InputBar.tsx            # Fixed bottom bar, camera + text input
│   ├── MessageBubble.tsx       # User and AI bubble variants
│   ├── DishCard.tsx            # Card inside AI bubble
│   ├── DetailSheet.tsx         # Half-page slide-up sheet
│   ├── TypingIndicator.tsx     # Three-dot animation
│   └── AuthGate.tsx            # Google Sign-In screen
├── lib/
│   ├── claude.ts               # Anthropic API wrapper
│   ├── firebase-admin.ts       # Firebase Admin SDK init
│   ├── firebase-client.ts      # Firebase client SDK init
│   ├── redis.ts                # Upstash Redis client
│   ├── r2.ts                   # Cloudflare R2 client
│   ├── image-resolver.ts       # Google Search → R2 → HuggingFace logic
│   ├── guardrails.ts           # Rate limit check + topic classifier
│   └── rate-limit.ts           # Firestore rate limit read/write
├── public/
│   ├── manifest.json           # PWA manifest
│   ├── icon-192.png
│   └── icon-512.png
└── next.config.js              # next-pwa config
```

---

## 13. Claude Prompt Reference

### Menu Analysis System Prompt
```
You are a menu assistant helping users understand restaurant dishes.
Given a photo of a menu:
1. Identify all dishes visible in the photo
2. Translate any non-English dish names and descriptions to English (keep original name too)
3. For each dish, write a short cross-cuisine similarity ("If you like X, you will enjoy this")
4. Return ONLY valid JSON matching the schema. No explanations, no markdown.
If the image is not a menu or is unreadable, return: {"error": "not_a_menu"}

Return schema:
{
  "dishes": [{
    "name": "string",
    "original_name": "string | null",
    "description": "string (max 2 sentences)",
    "similar_to": ["string", "string"],
    "flavor_tags": ["string"]
  }]
}
```

### Dish Query System Prompt
```
You are a food encyclopedia. Answer questions about dishes and ingredients only.
Return ONLY valid JSON. No markdown, no explanation outside JSON.
If the question is not about food, return: {"error": "not_food_related"}

Return schema:
{
  "name": "string",
  "description": "string (max 3 sentences)",
  "similar_to": ["string", "string"],
  "flavor_tags": ["string"]
}
```

### HuggingFace Image Generation Prompt Template
```
realistic food photography of {dish_name}, professional restaurant photo, 
well-lit, served on a clean white plate, high quality, appetizing
```

---

## 14. Guardrails Summary

| Guardrail | Where enforced | Action on fail |
|---|---|---|
| Auth token valid | Server, every route | 401 Unauthorized |
| Daily rate limit ≤ 15 | Server, before Claude call | 429, friendly message in UI |
| Text input ≤ 300 chars | Client + server | Disable send button / 400 |
| Image MIME type valid | Server | 400 Bad Request |
| Image size ≤ 1MB | Server (compress before Claude) | Auto-compressed, not rejected |
| Topic is food-related | Server (HuggingFace classifier) | 400, friendly UI message |
| Claude response is valid JSON | Server (JSON.parse) | Retry once, then generic error |
| Only one request at a time | Client (disable input while loading) | Button disabled during fetch |

---

## 15. Out of Scope (v1)

- Saved / bookmarked dishes
- Persistent chat history
- Push notifications
- Calorie, allergen, or nutritional information
- Multi-image menu upload in a single session
- Android-specific optimizations
- Admin dashboard for usage monitoring
- User-controlled rate limit overrides
- Offline AI features
