# Shopping-VIBO — Claude Code Project Guide

## Project Overview
Shopping-VIBO is een Belgische boodschappen prijsvergelijker die prijzen vergelijkt over 5 supermarktketens (Colruyt, Albert Heijn, Delhaize, Aldi, Carrefour). Gebruikers maken een boodschappenlijst en de app berekent de goedkoopste combinatie van winkels.

## Tech Stack
- **Frontend:** React 19 + Vite + TypeScript + React Router + React Query + Leaflet
- **Backend:** Express.js + TypeScript + Knex.js (PostgreSQL) + BullMQ (Redis)
- **Scraping:** Playwright (headless Chromium) voor 5 winkelketens
- **Database:** PostgreSQL 16 + Redis 7
- **Testing:** Jest (server), Vite (client)
- **CI/CD:** GitHub Actions
- **Deployment:** Docker multi-stage build

## Project Structure
```
shopping/
├── client/          # React frontend (Vite)
│   ├── src/
│   │   ├── pages/       # Route pages (Home, List, Optimize, Stores, Login, Pricing)
│   │   ├── components/  # Reusable UI components
│   │   ├── context/     # React Context (ShoppingList)
│   │   ├── hooks/       # Custom hooks (useProductSearch)
│   │   └── api/         # Axios API clients
│   └── public/          # Static assets + PWA manifest
├── server/          # Express backend
│   └── src/
│       ├── routes/      # API endpoints (auth, products, stores, shoppingList)
│       ├── services/    # Business logic (auth, product, store, optimization, matching)
│       ├── scrapers/    # Playwright scrapers per winkelketen
│       ├── jobs/        # BullMQ job queue + scheduler
│       ├── middleware/  # JWT auth middleware
│       └── db/          # Knex migrations + connection
├── docs/plans/      # Design & implementation docs
└── .github/workflows/  # CI/CD pipeline
```

## Commands
- `npm run dev` — Start both client + server (concurrently)
- `npm test --workspace=server` — Run server tests
- `npm run build --workspace=client` — Build frontend
- `npm run build --workspace=server` — Build backend
- `docker-compose up` — Start PostgreSQL + Redis

## Conventions
- TypeScript strict mode
- Service layer pattern (routes → services → DB)
- Knex migrations for schema changes
- Jest tests for all services
- Dutch language for user-facing content, English for code

## GitHub
- **Repo:** https://github.com/ellvinib/shopping-vibo
- **Main branch:** main
- **Development branch:** master (current)
- **CI:** GitHub Actions runs tests + builds on push/PR

## Paperclip.ing Integration
Dit project wordt beheerd via Paperclip.ing AI orchestratie. Zie `paperclip/` directory voor configuratie.
