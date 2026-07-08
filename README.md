# Menu Decoder

A mobile-first PWA that decodes restaurant menus — snap a photo of a menu and get each dish translated, described, and matched to something familiar.

## What it does

**Menu scanning**
- Take a photo of a menu and Gemini's vision model reads every dish on it.
- Non-English dish names and descriptions are translated to English, with the original name kept alongside.
- Each dish gets a short cross-cuisine comparison ("if you like X, you'll enjoy this") and a few flavor tags.
- A photo that isn't a menu (or is unreadable) is rejected with a friendly message instead of a garbage response.

**Dish lookup**
- Ask a freeform question about a dish or ingredient — same structured answer (description, comparisons, flavor tags), no photo needed.
- Off-topic questions are caught by a food-topic guardrail before they ever reach the model.

**Access & limits**
- Sign in with Google — no allowlist; the owner manages access manually by watching who's signed in.
- 15 AI calls per user per day, shared across both menu scans and dish questions, enforced server-side.

**Speed & cost control**
- Repeat dish questions are served from cache instead of re-calling the model.
- Food photos are cached too, so the same dish isn't looked up twice.
- Menu photos are resized and compressed in the browser before upload, so a full-resolution phone camera photo doesn't get sent as-is.

**Installability**
- Installable to a phone home screen via the PWA manifest — opens full-screen like a native app.

## Requirements

- Node.js v20+
- Accounts/API keys for: Firebase, Google Gemini, HuggingFace, Google Custom Search, Upstash Redis, Cloudflare R2 — see `SETUP.md` for the full walkthrough of each.

## How to run it

```
npm install
```

Fill in `.env.local` with real values (see `SETUP.md`), then:

```
npm run dev
```

Visit http://localhost:3000.

```
npm run build   # production build, also catches type errors
npm run start   # serve the production build locally
```

## Architecture & design decisions

**Framework & structure**
- Next.js 14 App Router. The chat UI is a single client component (`components/ChatScreen.tsx`); each AI-facing action is its own server route handler under `app/api/`.
- `lib/` holds one file per external integration (`gemini.ts`, `auth.ts`, `rate-limit.ts`, `redis.ts`, `r2.ts`, `image-resolver.ts`, `image-compress.ts`, `guardrails.ts`, `firebase-admin.ts`, `firebase-client.ts`). `components/` holds one component per UI piece.

**AI provider: Gemini, not Claude/OpenAI**
- Both AI calls here (menu OCR + short dish lookups) are lightweight structured-JSON tasks, not complex reasoning, so a fast/cheap model tier is the right fit.
- Gemini's free tier (Google AI Studio) needs no credit card, unlike Anthropic's — the deciding factor for a personal project.
- Pinned to the `gemini-flash-latest` alias rather than a specific model version, so the app automatically stays on Google's current recommended free-tier Flash model without code changes.
- Both routes use `responseSchema` + `responseMimeType: application/json` (Gemini's native structured-output mode) instead of relying on prompt instructions alone — the model is constrained to return valid JSON matching the schema, rather than just being asked nicely to.

**Auth & access control**
- Google Sign-In only, no invite list — access is managed manually by the owner via the Firebase Auth users list. Simplest thing that works for a small group of friends.
- Every API route independently verifies the Firebase ID token server-side via the Admin SDK (`lib/auth.ts`) — the client is never trusted to say who it is.

**Rate limiting & cost control**
- Daily limit is a single counter per user shared across menu scans and dish questions (not two separate limits), matching how a user actually experiences "how many things can I ask today."
- Enforced via a Firestore transaction (read-check-increment atomically) so concurrent requests from the same user can't race past the limit.
- Dish answers are cached in Upstash Redis (30-day TTL, keyed by normalized query text) — an identical question never calls the model twice.
- Resolved food photos are cached in Cloudflare R2, so image lookups for a dish only ever hit Google Custom Search once.
- Menu photos are downscaled (max 1600px on the long edge) and re-encoded as JPEG client-side, iterating quality down until under ~1MB, before upload — keeps Gemini's input small and avoids hitting the platform's request-body size limit on large camera photos.

**Guardrails**
- A HuggingFace zero-shot classifier checks that freeform questions are food-related before they reach Gemini.
- It fails *open*: if HuggingFace is unreachable, the query is allowed through rather than blocked. A third-party outage should never take down the core feature — worst case is one off-topic query costing a rate-limit call, not the app becoming unusable.

**Reliability: lazy client initialization**
- Every external SDK client (Gemini, Firebase Admin, Redis, R2) is constructed lazily on first use behind a getter function, never at module load.
- This matters because several of these SDKs validate credentials at construction time — without lazy init, `next build` would fail outright whenever `.env.local` has placeholder values, which defeats the point of a build step that's supposed to just check the code compiles.

**Failure handling philosophy**
- Image lookups degrade gracefully at every step — R2 cache miss → try Custom Search → try fetching the image → any failure at any point just falls through to returning an empty string, which the UI renders as a 🍽️ placeholder emoji instead of an error.
- API routes catch model/provider failures and return a short, friendly error message rather than leaking internals to the client.

**UI / visual design**
- Native mobile-messaging visual language: white background, blue accent, fully rounded message bubbles, minimal chrome.
- The whole app is constrained inside a fixed ~430px-wide column centered on a neutral backdrop, so it stays phone-shaped even in a wide desktop browser window instead of stretching edge-to-edge.
- Inter is self-hosted via `next/font` as a fallback font for non-Apple platforms, where the primary SF Pro system font isn't available.
