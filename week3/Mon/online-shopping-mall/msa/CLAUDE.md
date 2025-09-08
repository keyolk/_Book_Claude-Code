# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a microservices-based online shopping mall built with PNPM workspaces. The architecture consists of multiple independent services, frontend applications, shared packages, and supporting infrastructure. This is part of a learning project for Week 3 of a Claude Code book series.

## Architecture

### Directory Structure
- `services/` - 8 microservices (user, product, order, payment, shipping, cart, review, notification)
- `apps/` - Frontend applications (web React app, admin panel, mobile React Native)
- `packages/` - Shared packages (types, config, utils, shared utilities)
- `gateway/` - API Gateway service
- `docker/` - Docker configuration files
- `docs/` - Project documentation (PLAN.md, WBS.md, RISK.md)

### Service Architecture
- **API Gateway**: Single entry point on port 3000
- **User Service**: Authentication/JWT on port 3001 (PostgreSQL)
- **Product Service**: Catalog/inventory on port 3002 (MongoDB)
- **Order Service**: Order processing on port 3003 (PostgreSQL + RabbitMQ)
- **Payment Service**: Payment processing on port 3004 (PostgreSQL + RabbitMQ + Stripe)
- **Shipping Service**: Delivery tracking on port 3005 (PostgreSQL + RabbitMQ)
- **Cart Service**: Shopping cart on port 3006 (Redis)
- **Review Service**: Product reviews on port 3007 (MongoDB)
- **Notification Service**: Email/SMS on port 3008 (RabbitMQ + SendGrid + Twilio)

### Frontend Applications
- **Web App**: React + Vite on port 3100
- **Admin App**: React + Ant Design on port 3200
- **Mobile App**: React Native (development setup only)

## Common Development Commands

### Workspace Commands
```bash
# Install all dependencies
pnpm install

# Run all services in development mode
pnpm dev

# Build all packages/services
pnpm build

# Run all tests
pnpm test

# Lint all code
pnpm lint

# Type check all TypeScript
pnpm type-check

# Clean all build artifacts
pnpm clean
```

### Service-Specific Commands
```bash
# Run specific service (replace service-name)
pnpm --filter @shopping-mall/service-name dev

# Run specific app
pnpm --filter @shopping-mall/web-app dev

# Add dependency to specific service
pnpm --filter @shopping-mall/user-service add express

# Add shared package dependency
pnpm --filter @shopping-mall/user-service add @shopping-mall/shared
```

### Docker Commands
```bash
# Start all services with Docker Compose
pnpm docker:up

# Build all Docker images
pnpm docker:build

# Stop all containers
pnpm docker:down

# Start only databases (for local development)
docker-compose up postgres mongodb redis rabbitmq
```

### Testing Commands
```bash
# Run tests for all packages
pnpm test

# Run tests for specific service
pnpm --filter @shopping-mall/user-service test

# Run tests with coverage
pnpm test:coverage
```

## Development Workflow

### Code Quality
- ESLint configuration is shared across all packages
- Prettier for code formatting
- Husky for pre-commit hooks
- lint-staged for staged file linting
- TypeScript strict mode enabled

### Database Setup
The system uses three different databases:
- **PostgreSQL** (port 5432): User, Order, Payment, Shipping services
- **MongoDB** (port 27017): Product, Review services  
- **Redis** (port 6379): Cart service for session storage
- **RabbitMQ** (ports 5672, 15672): Message queue for async communication

### Environment Configuration
Each service requires environment variables. Copy `.env.example` files where available:
```bash
cp services/user/.env.example services/user/.env
```

### Service Dependencies
Services communicate through:
- **HTTP APIs** for synchronous calls via API Gateway
- **RabbitMQ** for asynchronous messaging (order, payment, shipping, notification)
- **Shared packages** for common types and utilities

## Key Implementation Details

### Package Management
- Uses PNPM workspaces with strict peer dependency resolution
- Shared packages are versioned independently but developed together
- All services use Node.js 18+ and are configured as ES modules where applicable

### Service Communication
- API Gateway handles routing, authentication, rate limiting, and load balancing
- Services are loosely coupled through message queues for event-driven communication
- Database per service pattern implemented for data isolation

### Frontend Architecture
- Web and Admin apps use React with different UI frameworks (vanilla CSS vs Ant Design)
- State management varies by app (Zustand for web app)
- Both use Vite for fast development and building

### Technology Stack
- **Backend**: Node.js, Express.js, TypeScript
- **Frontend**: React, TypeScript, Vite
- **Databases**: PostgreSQL, MongoDB, Redis
- **Message Queue**: RabbitMQ
- **API Documentation**: Available at `/docs` endpoints for each service
- **External APIs**: Stripe (payments), SendGrid (email), Twilio (SMS)

## Documentation References
- **Architecture Design**: `docs/PLAN.md` - Comprehensive microservices architecture documentation
- **Work Breakdown**: `docs/WBS.md` - Project planning and task breakdown
- **Risk Analysis**: `docs/RISK.md` and `docs/RISK_DB.md` - Technical risk assessments