# Event-Driven IT Helpdesk & Incident Management System

A containerized, event-driven IT Helpdesk & Incident Management web application built with a 5-container Docker Compose architecture, strict Category-Based Access Control (CBAC), and asynchronous RabbitMQ topic routing to category-specific Discord webhooks.

## Architecture Overview

| Container | Technology Stack | Exposed Ports | Role |
| :--- | :--- | :--- | :--- |
| `frontend-spa` | React 18, Vite, TypeScript, Bootstrap 5 (dark mode), TanStack Query, Chart.js, Fontsource, Nginx | `5173 -> 80` | Serves the responsive 7-view SPA with self-hosted typography and proxies `/api/*` requests to `backend-api` |
| `backend-api` | Node.js 20, Express, TypeScript, Prisma ORM, JWT, `bcrypt`, Zod, Swagger | `3000 -> 3000` | Exposes REST endpoints, enforces RBAC/CBAC, queries PostgreSQL, publishes AMQP events |
| `postgres-db` | PostgreSQL 16 (`postgres:16-alpine`) with `pgdata` volume | `5432 -> 5432` | Persistent relational storage for users, categories, certifications, tickets, and comments |
| `rabbitmq-broker` | RabbitMQ 3 (`rabbitmq:3-management-alpine`) with `rabbitmq_data` volume | `5672`, `15672` | Durable topic exchange (`helpdesk_topic_exchange`) routing `ticket.created.<category>` events |
| `notification-worker` | Node.js 20, TypeScript, `amqplib`, Axios, `discord.js`, Zod | None | Consumes `notifications_queue`, dispatches Discord embeds, and handles interactive status buttons |

## Prerequisites

- Docker Desktop (with Docker Compose v2)
- Optional for local non-container development: Node.js 20+ and npm

## Quick Start (Docker Compose)

1. Create your local environment file from the template:

   ```bash
   cp .env.example .env
   ```

   Update secrets (`POSTGRES_PASSWORD`, `JWT_SECRET`, `RABBITMQ_DEFAULT_PASS`) as needed. Optionally configure Discord webhook URLs (`DISCORD_WEBHOOK_HW`, `DISCORD_WEBHOOK_SW`, `DISCORD_WEBHOOK_LIC`, `DISCORD_WEBHOOK_NET`). If a webhook URL is left empty, the worker logs and skips delivery gracefully.

2. Build and start all five containers:

   ```bash
   docker compose up -d --build
   ```

   `backend-api` automatically applies Prisma migrations (`npx prisma migrate deploy`) on startup.

3. Seed the database with categories and demo accounts (idempotent):

   ```bash
   docker compose exec backend-api npm run prisma:seed
   ```

## Service URLs

- **Web Application (SPA):** `http://localhost:5173`
- **API Swagger Documentation:** `http://localhost:5173/api/docs` (or `http://localhost:3000/api/docs`)
- **API Health Check:** `http://localhost:5173/api/health`
- **RabbitMQ Management UI:** `http://localhost:15672`

## Seeded Demo Accounts

| Email | Password | Role | Certified Categories |
| :--- | :--- | :--- | :--- |
| `user@helpdesk.local` | `Password123!` | `USER` | None (Standard Reporter) |
| `admin.hw@helpdesk.local` | `Admin123!` | `ADMIN` | `HARDWARE` |
| `admin.lic@helpdesk.local` | `Admin123!` | `ADMIN` | `LICENSES` |
| `admin.sw@helpdesk.local` | `Admin123!` | `ADMIN` | `SOFTWARE`, `NETWORK` |

## Repository Structure

- `backend/` - Express + TypeScript REST API, Prisma schema/migrations, seed script, Jest/Supertest suite, and Dockerfile
- `worker/` - Standalone RabbitMQ consumer + Discord webhook dispatcher and Dockerfile
- `frontend/` - React 18 + Vite + Bootstrap 5 SPA, Nginx proxy config, and Dockerfile
- `docs/` - Project specification and minimal design documentation
- `e2e/` - Playwright End-to-End test suite (`auth.spec.ts`, `create-ticket.spec.ts`, `admin-cbac.spec.ts`)
- `.github/workflows/ci.yml` - GitHub Actions CI pipeline for static checks, unit/API tests, Docker stack boot, and Playwright E2E

## Automated Testing & CI/CD

### Backend Unit & API Tests (Jest + Supertest)

```bash
cd backend
npm test
npm run test:coverage
```

### End-to-End Tests (Playwright)

Ensure the 5-container Docker Compose stack is running and seeded (`http://localhost:5173`), then run:

```bash
cd e2e
npm install
npx playwright install chromium
npm test
```

Use `npm run test:all` in `e2e/` to run across Chromium, Firefox, and WebKit (install all browsers first via `npx playwright install`).

### GitHub Actions CI

Every `push` and `pull_request` triggers `.github/workflows/ci.yml`:
1. **`quality-and-unit-tests`**: runs `typecheck`, `lint`, `build` across all packages plus Jest/Supertest tests in `backend/`.
2. **`e2e-docker-stack`**: builds and starts the 5-container Docker Compose stack, runs Prisma migrations and seeding, and executes the Playwright E2E suite in headless Chromium.

## Local Verification Commands

Inside `backend/`, `worker/`, `frontend/`, or `e2e/`:

```bash
npm run typecheck
npm run lint
npm run build
```
