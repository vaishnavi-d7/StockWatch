# StockWatch

Full-stack inventory management application built with **Spring Boot (Java 21)**, **PostgreSQL**, and an **Expo / React Native (TypeScript)** web & mobile client, featuring dual-currency (**USD / INR**) valuation, CSV export, and **AURON**, an integrated Q/A and Web Speech voice reminder assistant.

---

## Features

- **Inventory CRUD & Audit Trail**
  - Track items (`name`, `sku`, `category`, `supplier`, `quantity`, `lowStockThreshold`, `unit`, `unitPrice`, `currency`) in PostgreSQL (`items` and `stock_movements` tables).
  - Stock quantities change only via transactional adjustments (`POST /api/items/{id}/adjust`), preventing negative inventory and recording every delta and reason.
- **Low-Stock & Out-of-Stock Alerts**
  - Highlights `Out of stock` (`quantity == 0`), `Low stock` (`quantity <= lowStockThreshold`), and `In stock` items across Dashboard, Items, and Item Detail screens.
  - Actionable **Needs restock** list on the Dashboard and one-tap **Quick restock** on Item Detail.
- **Dual-Currency Valuation (`USD` & `INR`)**
  - Items can store unit prices in `USD` or `INR`.
  - Backend computes total and per-category valuations in both `USD` and `INR` using a fixed conversion rate (`1 USD = 85.00 INR`), with a persistent header toggle (`₹ INR` / `$ USD`) and `en-IN` formatting.
- **CSV Export & Sample Inventory Seed**
  - `GET /api/items/export` generates a 13-column CSV (`ID,Name,SKU,Category,Supplier,Quantity,Unit,UnitPrice,Currency,TotalValue,LowStockThreshold,Status,UpdatedAt`).
  - `POST /api/items/seed` idempotently loads 6 sample items for quick demos.
- **AURON Voice & Q/A Assistant**
  - Rule-based live database Q/A (`POST /api/assistant/ask`, with a client-side fallback if unavailable) answering questions about low stock, out-of-stock items, USD/INR valuation, category breakdowns, recent movements, and specific items/SKUs.
  - Web Speech API integration (`SpeechSynthesis` & `SpeechRecognition`) announcing UI actions (creates, updates, stock adjustments, deletes, sample loads, CSV exports, tab currency switches, and low-stock reminders) with an **Action Reminders** log and mute toggle on web.

---

## Tech Stack

- **Backend:** Java 21, Spring Boot 4.1.2, Spring WebMVC, Spring Data JPA, Jakarta Bean Validation, PostgreSQL, H2 (test scope)
- **Frontend:** React Native `0.88`, Expo SDK `~58`, Expo Router, TypeScript `~6.0`
- **Containerization:** Multi-stage `Dockerfile` (`eclipse-temurin:21-jdk` build -> `eclipse-temurin:21-jre` runtime) for the Spring Boot backend

---

## Project Structure

```text
stockwatch/
├── Dockerfile                          # Multi-stage Docker build for backend API
├── pom.xml                             # Maven dependencies & Spring Boot config
├── src/
│   ├── main/java/com/stockwatch/stockwatch/
│   │   ├── config/CorsConfig.java
│   │   ├── controller/                 # ItemController, AssistantController, ApiExceptionHandler
│   │   ├── dto/                        # Request/Response records & validation annotations
│   │   ├── model/                      # Item, StockMovement JPA entities
│   │   ├── repository/                 # ItemRepository, StockMovementRepository
│   │   └── service/                    # ItemService, AssistantService
│   ├── main/resources/application.properties
│   └── test/                           # ItemControllerTests (H2 + MockMvc), StockwatchApplicationTests
└── mobile/
    ├── package.json
    └── src/
        ├── api/client.ts               # REST client + AURON 404 fallback
        ├── app/
        │   ├── _layout.tsx             # Root Stack + CurrencyProvider + AuronProvider
        │   ├── (tabs)/
        │   │   ├── index.tsx           # Dashboard (KPIs, Needs restock, Category breakdown, Activity)
        │   │   ├── items.tsx           # Search, category chips, low-stock filter, CSV export
        │   │   └── auron.tsx           # AURON Q/A chat, Mic input & Action Reminders feed
        │   └── item/
        │       ├── [id].tsx            # Item detail, +/- & custom adjustments, history
        │       └── form.tsx            # Create / Edit item form
        ├── types/index.ts
        └── utils/                      # auron.tsx, currency.tsx, alerts.ts, format.ts
```

---

## REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/items` | List items (`?search=`, `?lowStock=true`, `?category=`) |
| `GET` | `/api/items/{id}` | Get single item |
| `POST` | `/api/items` | Create item (`@Valid` `ItemRequest`) |
| `PUT` | `/api/items/{id}` | Update item metadata (quantity unchanged) |
| `DELETE` | `/api/items/{id}` | Delete item and its stock movements |
| `POST` | `/api/items/{id}/adjust` | Adjust stock (`@Valid` `AdjustRequest`: non-zero `delta`, non-blank `reason`) |
| `GET` | `/api/items/{id}/movements` | List item stock movement history |
| `GET` | `/api/items/export` | Export inventory as CSV (`text/csv`) |
| `POST` | `/api/items/seed` | Idempotently seed 6 sample items |
| `GET` | `/api/dashboard` | KPIs, low-stock items, category breakdown, recent movements |
| `POST` | `/api/assistant/ask` | Ask AURON a live inventory question (`@Valid` `AssistantRequest`) |

---

## Running Locally

### Prerequisites
- **Java 21** & **Maven** (or `./mvnw` / `.\mvnw.cmd`)
- **PostgreSQL** (default config expects database `stockwatch` on `localhost:5433` with user/password `stockwatch`)
- **Node.js** & **npm**

### 1. Environment Variables
Backend (`src/main/resources/application.properties` defaults):
- `DB_URL` (default: `jdbc:postgresql://localhost:5433/stockwatch`)
- `DB_USER` (default: `stockwatch`)
- `DB_PASSWORD` (default: `stockwatch`)
- `PORT` (default: `8080`)

Frontend (`mobile/.env`):
```env
EXPO_PUBLIC_API_URL=http://localhost:8080
```
*(Use your machine's LAN IP instead of `localhost` when testing via Expo Go on a physical device.)*

### 2. Start the Backend
```powershell
.\mvnw.cmd spring-boot:run
```
Backend runs at `http://localhost:8080`.

### 3. Start the Web / Mobile App
```powershell
cd mobile
npm install
npm run web
```
Web app runs at `http://localhost:8081` (or use `npm start` for Expo Go / Android / iOS).

---

## Testing & Verification

### Backend Tests
Tests run against an in-memory **H2** database configured in PostgreSQL compatibility mode (`src/test/resources/application.properties`):
```powershell
.\mvnw.cmd test
```

### Frontend Typecheck
```powershell
cd mobile
npx tsc --noEmit
```

---

## Docker (Backend)

Build and run the Spring Boot backend container:
```bash
docker build -t stockwatch-api .
docker run -p 8080:8080 \
  -e DB_URL=jdbc:postgresql://host.docker.internal:5433/stockwatch \
  -e DB_USER=stockwatch \
  -e DB_PASSWORD=stockwatch \
  stockwatch-api
```
