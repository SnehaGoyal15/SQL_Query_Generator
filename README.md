# AI-Powered SQL Query Generator

This repository is scaffolded as a split-stack project with separate `backend/` and `frontend/` folders, matching the architecture document that was attached with the request.

## Structure

- `backend/` - Express API, models, middleware, services, and utilities
- `frontend/` - Vite + React client application
- `docs/` - Supporting documentation
- `docker-compose.yml` - Local MongoDB service

## Quick start

1. Install backend dependencies:

```bash
cd backend
npm install
npm run dev
```

2. Install frontend dependencies:

```bash
cd frontend
npm install
npm run dev
```

3. Add your environment values using the provided `.env.example` files.

   - Backend AI generation now supports `GEMINI_API_KEY` and optional `OPENAI_API_KEY`.
   - Set `AI_PROVIDER=gemini` to force Gemini, or leave it on `auto` to pick the first available key.
   - The frontend guest workspace allows up to 5 generations before the login gate appears.

## Notes

- The current codebase is a working starter with a Gemini/OpenAI-backed SQL generator path.
- The backend exposes health and feature routes so the structure is runnable once dependencies are installed.
- The frontend includes a guest-first SQL workspace with login gating after the free limit.
