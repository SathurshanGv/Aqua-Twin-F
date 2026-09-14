# AquaTwin Trainer Backend

Digital Twin Training Platform backend for hybrid aquaculture systems.

## Tech Stack

- Node.js + Express.js + TypeScript
- Firebase Admin SDK (Auth, Firestore, Realtime Database)
- MongoDB + Mongoose (scenarios, training sessions, readiness history)
- Google Gemini API (AI advisor)
- Python child_process bridge (ML models)
- Zod validation, Winston logging

## Project Structure

```
backend/
├── src/
│   ├── config/         # Environment, Firebase, MongoDB config
│   ├── controllers/    # HTTP request handlers
│   ├── routes/         # API route definitions
│   ├── services/       # Core business logic
│   ├── middleware/     # Auth, error, logging, validation
│   ├── models/         # Mongoose schemas
│   ├── integrations/   # Third-party integrations
│   ├── utils/          # Helpers, calculations, logger
│   ├── types/          # TypeScript types
│   └── server.ts       # Entry point
├── ml_models/          # Python ML model scripts
├── .env.example
├── package.json
├── tsconfig.json
└── jest.config.js
```

## Setup

1. Copy `.env.example` to `.env` and fill in credentials.
2. Place Firebase service account JSON and configure `FIREBASE_*` vars.
3. Ensure MongoDB is running locally or set `MONGODB_URI`.
4. Install dependencies:
   ```bash
   npm install
   ```
5. Run in development:
   ```bash
   npm run dev
   ```
6. Build for production:
   ```bash
   npm run build
   npm start
   ```

## API Overview

| Method | Endpoint                                      | Description                    |
| ------ | --------------------------------------------- | ------------------------------ |
| POST   | `/api/v1/auth/verify`                         | Verify Firebase token          |
| POST   | `/api/v1/auth/register`                       | Register user                  |
| GET    | `/api/v1/farms/:farmId/ponds`                 | List all ponds                 |
| GET    | `/api/v1/farms/:farmId/ponds/:pondId`         | Get pond state                 |
| POST   | `/api/v1/farms/:farmId/ponds/:pondId`         | Update pond state              |
| GET    | `/api/v1/farms/:farmId/ponds/:pondId/history` | Pond history                   |
| POST   | `/api/v1/scenarios`                           | Create scenario                |
| GET    | `/api/v1/scenarios/:scenarioId`               | Get scenario                   |
| POST   | `/api/v1/scenarios/run`                       | Run scenario prediction        |
| GET    | `/api/v1/farms/:farmId/scenarios`             | Scenario history               |
| POST   | `/api/v1/advisor`                             | Get AI advice                  |
| POST   | `/api/v1/advisor/state`                       | Get advice with explicit state |
| GET    | `/api/v1/farms/:farmId/readiness`             | Latest readiness score         |
| POST   | `/api/v1/farms/:farmId/readiness/calculate`   | Recalculate score              |
| GET    | `/api/v1/farms/:farmId/readiness/history`     | Score history                  |
| GET    | `/health`                                     | Health check                   |

## Environment Variables

See `.env.example` for all required variables.

- `PORT` — Server port (default 3000)
- `FIREBASE_PROJECT_ID`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_CLIENT_EMAIL` — Firebase Admin
- `FIREBASE_DATABASE_URL` — Firebase Realtime Database URL
- `MONGODB_URI` — MongoDB connection string
- `GEMINI_API_KEY` — Google Gemini API key
- `PYTHON_PATH` — Python executable path
- `ML_MODELS_PATH` — Directory containing Python model scripts
