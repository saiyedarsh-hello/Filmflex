# FilmFlex

FilmFlex is a cross-platform film and television discovery, logging, and social recommendation application built with Expo, React Native, and TypeScript, paired with a Next.js and Neon Postgres backend.

---

## Overview

FilmFlex lets users browse trending movies and series, track what they have watched with half-star ratings and rewatch counts, curate a personal watchlist and top-five showcase, and share title recommendations directly with friends.

### Core Features

- **Home and Editorial Feeds**: Infinite-looping Top 10 Popular Movies carousel with poster-reactive background lighting, alongside Popular Shows, Recently Released Movies, and a quick-access My List summary.
- **Discover and Search**: Curated mood and genre mixes, interactive spotlight shuffle deck, All / Films / Series underline tabs, debounced keyword search, and hardware back-gesture support that returns from genre views to the main Discover screen before exiting.
- **Media Details and Logging**: Trailer links, synopses, TMDB and critic rating pills, cast row, season and episode browser for TV series, half-star rating sheet with favorite/rewatch toggles, and a long-press radial quick-actions menu.
- **Profile and Showcase**: Customizable profile header with bio, public/private visibility toggle, a 5-title favorite showcase picker, categorized rated movies and shows, and a draggable settings sheet with audio toggle and OTA update controls.
- **Friends and Recommendations**: Username-only search (accounts are not exposed until searched), follow request workflow for private profiles, friend rating badges inside title detail views, 1-to-1 recommendation threads, and swipeable in-app recommendation banners.
- **Authentication and Sync**: Independent JWT authentication backed by Neon Postgres with 6-digit SMTP email OTP verification, strong password validation, and live username availability checks.
- **Launch Intro and Offline Handling**: Cursive wordmark launch sequence that transitions into a centered `F` loading indicator until feeds hydrate, paired with a full-screen offline screen when connectivity drops.

---

## Tech Stack

### Mobile Client (`cinepulse-mobile`)

- **Framework**: Expo (`~58.1.4`), React Native (`0.88.2`), React (`19.3.0`), TypeScript (`~6.0.3`)
- **Routing**: Expo Router (`~58.1.1`) with typed routes and React Compiler enabled
- **Animations and Vector Graphics**: `react-native-reanimated`, `react-native-gesture-handler`, `react-native-svg`
- **Media, Audio, and Updates**: `expo-image`, `expo-audio`, `expo-font`, `expo-updates`, `expo-web-browser`, `expo-system-ui`

### Backend and Database (`Movies`)

- **API and Web**: Next.js (`14.2.23`) deployed on Vercel
- **Database**: Neon Serverless Postgres (`@neondatabase/serverless`)
- **Authentication and Email**: `jose` (JWT), `bcryptjs` (password hashing), `nodemailer` (SMTP OTP delivery)
- **External Metadata**: TMDB API, TVmaze, OMDb, MDBList

---

## Project Structure

```text
cinepulse-mobile/
├── assets/
│   └── images/                 # App icons, adaptive icons, and splash assets
├── src/
│   ├── app/
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx     # Floating pill tab bar layout
│   │   │   ├── home.tsx        # Top 10 spotlight, shows, releases, and My List preview
│   │   │   ├── discover.tsx    # Curated mixes, spotlight deck, search, and genre views
│   │   │   ├── friends.tsx     # Friends tab wrapper
│   │   │   ├── watchlist.tsx   # Saved watchlist with All / Films / Series filter
│   │   │   └── my-list.tsx     # Logged films and series archive
│   │   ├── movie/[id].tsx      # Movie detail route
│   │   ├── tv/[id].tsx         # TV series detail route
│   │   ├── user/[username].tsx # Public / friend profile route
│   │   ├── profile.tsx         # Current user profile screen
│   │   ├── friends.tsx         # Standalone friends route
│   │   ├── explore.tsx         # Explore route
│   │   ├── index.tsx           # Initial redirect into tabs
│   │   └── _layout.tsx         # Root providers, global modals, intro, and OTA update check
│   ├── components/             # Reusable UI, modals, cards, and animations
│   ├── constants/              # Color palettes, typography, spacing, and mood presets
│   ├── context/                # AuthContext and CinePulseContext state providers
│   ├── hooks/                  # Modal transitions and tab re-press scroll/reset hooks
│   ├── lib/                    # API clients, auth storage, haptics, sound, and network monitor
│   └── types/                  # TypeScript definitions for media and social entities
├── app.json                    # Expo configuration and OTA update runtime settings
├── eas.json                    # EAS development, preview, and production build profiles
├── package.json
└── tsconfig.json
```

---

## Getting Started

### Prerequisites

- Node.js 18 or newer
- npm
- Expo CLI / EAS CLI (`npx eas-cli@latest`) for native builds and OTA updates
- Android Studio emulator, iOS Simulator, or a physical device with the development/preview APK installed

### 1. Install Dependencies

```bash
npm install
```

If you need to install Expo-managed dependencies cleanly:

```bash
npx expo install @expo-google-fonts/dancing-script
```

### 2. Configure Environment Variables

Create a `.env` file in the root of `cinepulse-mobile` if you want to override the backend API endpoint:

```env
EXPO_PUBLIC_API_URL=http://localhost:3000
```

When `EXPO_PUBLIC_API_URL` is omitted:
- In development (`__DEV__`), the app automatically derives your machine's LAN IP from Metro's `hostUri` on port `3000`.
- In release builds, it defaults to `https://filmflex-backend.vercel.app`.

### 3. Backend Environment Variables (`Movies`)

The companion Next.js API server requires the following variables in `.env.local` and Vercel project settings:

```env
# Primary Movie and TV Metadata
TMDB_API_KEY=your_tmdb_api_key_here
TMDB_READ_ACCESS_TOKEN=
TMDB_BASE_URL=https://api.themoviedb.org/3
TMDB_IMAGE_BASE_URL=https://image.tmdb.org/t/p

# Optional Critic Ratings Enrichment
OMDB_API_KEY=
MDBLIST_API_KEY=

# Neon Postgres, JWT Auth, and Gmail SMTP OTP
DATABASE_URL=postgresql://user:password@ep-example.us-east-2.aws.neon.tech/neondb?sslmode=require
AUTH_JWT_SECRET=replace_with_long_random_secret
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your_gmail@gmail.com
SMTP_PASS=your_16_char_app_password
SMTP_FROM="FilmFlex <your_gmail@gmail.com>"

NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Run the App

```bash
npm start
```

Platform shortcuts:

```bash
npm run android
npm run ios
npm run web
```

---

## Database Schema

The backend automatically initializes the Neon Postgres schema on first request (`ensureSchema` in `src/lib/db.ts`) with the following tables:

| Table | Purpose |
| :--- | :--- |
| `users` | Account credentials, bcrypt password hashes, and email verification state |
| `email_otps` | Hashed 6-digit verification codes, attempt counters, and expiry timestamps |
| `profiles` | Unique usernames, display names, bios, privacy flags, and top-5 favorite IDs |
| `user_media_entries` | Watchlist items, watched logs, half-star ratings, favorites, and rewatch counts |
| `follows` | Accepted friend connections and pending follow requests |
| `recommendations` | Direct film/series recommendations and metadata snapshots sent between users |
| `custom_lists` / `custom_list_items` | User list metadata and ordered media items |

---

## Verification and Deployment

### TypeScript and Linting

```bash
npx tsc --noEmit
npm run lint
```

### Native Builds (EAS Build)

Build profiles are defined in `eas.json` (`development`, `preview`, and `production` Android APKs):

```bash
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform android --profile production
```

### Over-the-Air Updates (EAS Update)

For JavaScript, styling, and asset changes that do not modify native dependencies:

```bash
npx eas-cli@latest update --channel preview --message "Describe update"
npx eas-cli@latest update --channel production --message "Describe update"
```

Users can apply downloaded updates from the restart prompt or manually via Profile Settings under App Updates.
