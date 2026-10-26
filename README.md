# FlowSeller AI — Unified Multi-Marketplace E-Commerce SaaS Platform

[![Node.js](https://img.shields.io/badge/Node.js-v22-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-v19-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-v7-3178C6.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-v8-646CFF.svg)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38B2AC.svg)](https://tailwindcss.com/)
[![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas-47A248.svg)](https://www.mongodb.com/atlas)

**FlowSeller AI** (featuring the **Utraj Seller Desk** engine) is an enterprise-grade, multi-tenant e-commerce SaaS platform designed to manage and synchronize listings, inventory, orders, analytics, and automated operations across major marketplaces—including **Amazon India**, **Flipkart**, **Meesho**, and **Shopify**—from a unified dashboard.

---

## 🌟 Key Features

### 1. Multi-Marketplace Management
- **Central Product Catalog**: Manage a single source of truth for products with multi-currency pricing, barcodes (EAN/UPC), brands, dimensions, HSN codes, GST tax rates, and variant matrices (Size, Color, Material).
- **Channel Listing Generator**: Prepare and publish products to Amazon (ASIN), Flipkart (FSN), Meesho (Supplier Catalog), and Shopify with marketplace-specific attribute validations.
- **Controlled Stock Synchronization**: Real-time stock allocation and reconciliation preventing cross-channel overselling.
- **Unified Orders Pipeline**: Cross-channel order tracking, shipping carriers (Amazon Shipping, Ekart, Shadowfax, Delhivery), customer detail sanitization, and automated status transitions.
- **Bulk Operations**: CSV catalog bulk importer and multi-marketplace bulk publisher with independent per-channel result logs.

### 2. Enterprise Multi-Tenant Data Isolation
- Strict server-side tenancy enforcement (`businessId: biz_${userId}`) on every database query, mutation, and aggregation.
- Role-based scoping prevents cross-account data leakage across products, orders, inventory, and connections.
- Secure Bearer token validation with claims decoding on all protected API routes.

### 3. Production-Grade Authentication & Security
- **Salted PBKDF2 Password Hashing**: 10,000 iterations with 32-character cryptographic salt and 128-character SHA-512 digest. Plaintext passwords are never stored.
- **Stateless HMAC-SHA256 Tokens**: High-entropy tokens with individual `jti` nonces, tamper rejection, and automatic 7-day expiration.
- **Session Revocation on Logout**: In-memory token revocation registry invalidates sessions immediately on `POST /api/auth/logout`.
- **Brute-Force Rate Limiting**: 15-minute sliding window rate limiter (max 10 failed attempts) on `POST /api/auth/login`. Returns HTTP 429 when exceeded.
- **Account Enumeration Protection**: Generic error messages (`"Invalid email or password."`) returned for both invalid passwords and non-existent accounts.
- **Zero Auto-Login**: Unauthenticated sessions strictly display the login page; user credentials must be explicitly authenticated.

### 4. Dual-Tier Persistence Architecture (MongoDB Atlas Primary)
- **Primary Tier — MongoDB Atlas**: 16 dedicated collections with compound indexes, schema validation, and safe connection pooling.
- **Fault-Tolerant Circuit Breaker**: Prevents server stalls and OpenSSL TLS errors when credentials are misconfigured or unwhitelisted.
- **Secondary Tier — In-Memory + SQL Fallback**: Synchronized in-memory fallback tier ensuring zero downtime if external cloud databases are undergoing maintenance.
- **Zero Secret Exposure**: Passwords and URIs are sanitized (`//user:******@cluster...`) across all logs, error stacks, and health endpoints.

### 5. AI Assistant & Business Intelligence
- Powered by Google Gemini and OpenRouter integration.
- Provides deterministic calculations, GMV breakdown, channel profit margins, return rate analysis, and automated daily operational summaries.
- Complete PII sanitization ensuring customer personal information is never dispatched to AI models.

---

## 📂 Project Architecture

```
├── .env.example                     # Environment variables template
├── metadata.json                    # AI Studio applet capabilities
├── package.json                     # Node.js dependencies and scripts
├── server.ts                        # Full-stack entry point (Express + Vite middlewares)
├── tsconfig.json                    # TypeScript compiler configuration
├── vite.config.ts                   # Vite build configuration
├── src/
│   ├── App.tsx                      # Root component with session verification & routing
│   ├── main.tsx                     # React client mounting entry
│   ├── types.ts                     # Core domain interfaces and schemas
│   ├── index.css                    # Tailwind CSS imports & theme styling
│   ├── components/                  # React UI Views & Modals
│   │   ├── LoginPage.tsx            # Secure login, registration & reset flows
│   │   ├── DashboardView.tsx        # Executive KPIs, revenue stats & channel cards
│   │   ├── ProductsView.tsx         # Central product catalog grid & management
│   │   ├── ProductFormModal.tsx     # Product create & edit modal with variants
│   │   ├── BulkImportModal.tsx      # CSV catalog bulk import engine
│   │   ├── InventoryView.tsx        # Multi-location stock & reorder levels
│   │   ├── OrdersView.tsx           # Multi-marketplace order management
│   │   ├── ListingsView.tsx         # Channel-specific listing status & publish
│   │   ├── MarketplacesView.tsx     # Channel credentials & connection hubs
│   │   ├── AnalyticsView.tsx        # Sales volume, margins & metrics charts
│   │   ├── ProfitView.tsx           # Net profit calculator & expense tracking
│   │   ├── ShippingView.tsx         # Logistics, courier tracking & manifestos
│   │   ├── PackagingView.tsx        # Package dimensions & weight optimization
│   │   ├── AiAssistantView.tsx      # AI copilot for e-commerce insights
│   │   ├── AutomationCenterView.tsx # Automated sync & alert trigger rules
│   │   ├── SettingsView.tsx         # Store profile, GSTIN & security settings
│   │   └── marketplace/
│   │       ├── SharedProductWorkflowModal.tsx # Multi-channel publish workflow
│   │       └── MarketplaceBatchSyncModal.tsx  # Multi-marketplace batch sync
│   ├── server/                      # Server-Side Backend Modules
│   │   ├── app.ts                   # Express server setup and static asset handlers
│   │   ├── auth.ts                  # PBKDF2 hashing, token issuance, & revocation
│   │   ├── routes.ts                # RESTful API endpoints & protected controllers
│   │   ├── storage.ts               # Multi-tenant data access layer & fallback engine
│   │   ├── listingsService.ts       # Marketplace validation & publishing logic
│   │   ├── authTestSuite.ts         # 13-test automated authentication suite
│   │   ├── mongoTestSuite.ts        # 15-test automated MongoDB Atlas suite
│   │   ├── marketplaceTestSuite.ts  # 13-test automated marketplace sync suite
│   │   ├── db/
│   │   │   ├── mongodb.ts           # MongoDB client pooler & circuit breaker
│   │   │   ├── mongoSchemas.ts      # Schema definitions for 16 collections
│   │   │   └── mongoStorage.ts      # MongoDB Atlas multi-tenant persistence DAL
│   │   ├── amazon/                  # Amazon SP-API modules & test runners
│   │   └── ai/                      # AI assistant controllers & calculation suite
│   └── services/
│       ├── api.ts                   # Frontend API client with Bearer token injection
│       └── clientStore.ts           # Client offline fallback storage manager
```

---

## 🗄️ MongoDB Collections Architecture

The database architecture defines 16 multi-tenant collections in `src/server/db/mongoSchemas.ts`:

| Collection | Key Fields | Indexes & Constraints |
|---|---|---|
| `users` | `id`, `email`, `passwordHash`, `role`, `activeBusinessId` | `email` (Unique, lowercase) |
| `businesses` | `id`, `name`, `storeName`, `ownerId`, `currency`, `tier` | `ownerId` |
| `marketplaceConnections` | `businessId`, `code`, `provider`, `status`, `storeId` | Compound: `[businessId, code]` |
| `products` | `businessId`, `productId`, `sku`, `price`, `stock`, `variants` | Compound: `[businessId, sku]` (Unique) |
| `productImages` | `businessId`, `productId`, `storageKey`, `url`, `mimeType` | `[businessId, productId]` |
| `marketplaceListings` | `businessId`, `productId`, `marketplace`, `status`, `externalId` | `[businessId, marketplace, productId]` |
| `inventory` | `businessId`, `sku`, `totalStock`, `available`, `reserved` | Compound: `[businessId, sku]` (Unique) |
| `orders` | `businessId`, `marketplace`, `externalOrderId`, `amount`, `status` | Compound: `[businessId, marketplace, externalOrderId]` (Unique) |
| `orderItems` | `businessId`, `orderId`, `sku`, `quantity`, `unitPrice` | `[businessId, orderId]` |
| `syncJobs` | `businessId`, `marketplace`, `jobType`, `status`, `durationMs` | `[businessId, createdAt]` |
| `automationRules` | `businessId`, `ruleKey`, `enabled`, `category`, `configOptions` | `[businessId, ruleKey]` |
| `notifications` | `businessId`, `type`, `severity`, `title`, `isRead` | `[businessId, isRead, createdAt]` |
| `businessExpenses` | `businessId`, `category`, `amount`, `currency`, `incurredAt` | `[businessId, incurredAt]` |
| `aiInsights` | `businessId`, `insightType`, `priority`, `actionableRecommendation` | `[businessId, priority]` |
| `activityLogs` | `businessId`, `userId`, `action`, `entityType`, `ipAddress` | `[businessId, createdAt]` |
| `subscriptions` | `businessId`, `planName`, `status`, `currentPeriodEnd` | `businessId` |

---

## ⚙️ Environment Configuration

Create a `.env` file in the root directory based on `.env.example`:

```bash
# MongoDB Atlas Connection String
# Format: mongodb+srv://<USERNAME>:<PASSWORD>@<CLUSTER>.mongodb.net/?retryWrites=true&w=majority
MONGODB_URI="mongodb+srv://<USERNAME>:<PASSWORD>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority"
MONGODB_DB_NAME="flowseller_ai"

# AI Capabilities (Optional / Fallback)
GEMINI_API_KEY="your-gemini-api-key"
OPENROUTER_API_KEY="your-openrouter-api-key"

# App Host URL
APP_URL="http://localhost:3000"
```

> **Note on MongoDB Atlas:** Ensure your IP address is whitelisted in MongoDB Atlas under **Network Access** (or add `0.0.0.0/0` for cloud deployment). If credentials are missing or the password component is omitted, FlowSeller AI will gracefully operate in fallback storage mode without throwing fatal exceptions.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 20+ (Node 22 recommended)
- npm or yarn

### Installation
```bash
# Clone the repository
git clone https://github.com/your-username/flowseller-ai.git
cd flowseller-ai

# Install dependencies
npm install
```

### Development
Start the unified full-stack server (port 3000):
```bash
npm run dev
```

### Build & Production
```bash
# Typecheck codebase
npm run lint

# Build client bundle
npm run build

# Start production server
npm run start
```

---

## 🧪 Built-In Automated Verification Suites

FlowSeller AI includes dedicated, production test suites accessible via HTTP API:

| Suite | Endpoint | Tests | Coverage |
|---|---|:---:|---|
| **Authentication & Tenancy** | `GET /api/auth/test` | 13/13 | PBKDF2 hashing, tokens, rate limiting, generic errors, multi-tenant isolation, session invalidation on logout. |
| **MongoDB Atlas Engine** | `GET /api/mongodb/test` | 15/15 | Connection pooling, CRUD on collections, compound unique deduplication, image metadata, secret masking. |
| **Multi-Marketplace Pipeline** | `GET /api/marketplace/test` | 13/13 | Amazon, Flipkart, Meesho, and Shopify catalog validation, bulk publishing, CSV importer, stock sync. |
| **Amazon SP-API Gateway** | `GET /api/amazon/test` | 8/8 | LWA token refresh, pagination cursors, 429 exponential backoff, order deduplication, safe disconnect. |
| **Deterministic AI Engine** | `GET /api/ai/test` | 5/5 | PII masking, cross-seller data isolation, revenue calculations, 7 core business analytical questions. |
| **Unified System Audit** | `GET /api/system/audit` | 44/44 | Runs all test suites in parallel and outputs consolidated JSON health and diagnostic summaries. |

---

## 🔒 Security & Privacy Practices

- **Zero Plaintext Credentials**: All passwords use cryptographically salted PBKDF2.
- **Sanitized Logging**: All connection strings and error logs mask database passwords and API tokens.
- **PII Scrubbing**: Customer names, emails, and physical shipping addresses are sanitized prior to processing by AI models.
- **Zero Auto-Login**: The app requires explicit authentication and enforces token revocation upon logout.

---

## 📄 License
This project is licensed under the MIT License.
