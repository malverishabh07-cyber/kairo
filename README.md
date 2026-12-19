# Kairo (Synapse Study Hub)

**Think Faster. Learn Smarter.**

- **Live App (Vercel):** https://kairo-tan-nine.vercel.app
- **Repository:** https://github.com/malverishabh07-cyber/kairo

A unified AI-powered study workspace built with TanStack Start, React, Tailwind CSS, and Supabase — combining a Dashboard, AI Assistant, Study Planner, Focus Timer, Quiz Generator, Resume Builder, Career Roadmap, and Analytics.

## Running Locally

### Prerequisites

- Node.js 20+ and npm

### Setup & Start

```sh
cp .env.example .env
# Fill in your Supabase credentials in .env
npm install
npm run dev
```

The app will start on **http://localhost:8080**.

You can sign in with Supabase auth or click **Continue as guest** on `/auth` to use the full workspace locally with browser storage.

## Scripts

- `npm run dev` — Start the local Vite development server (`http://localhost:8080`)
- `npm run build` — Build for production
- `npm run preview` — Preview the production build
- `npm run lint` — Run ESLint
- `npm run format` — Format code with Prettier
