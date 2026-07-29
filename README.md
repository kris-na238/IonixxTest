# Order Splitter API

A proof-of-concept REST API that splits a total investment amount across a model
portfolio's weighted stocks, tells the caller when the resulting order will execute
(markets trade Mon-Fri), and returns historic orders. Built for Ionixx's Backend
Developer take-home challenge.

## Requirements

- Node.js 20+
- npm

## Setup

```bash
npm install
cp .env.example .env
```

## Running

```bash
npm run dev     # hot-reload dev server (ts-node-dev)
npm run build    # compile TypeScript to dist/
npm start        # run the compiled build (after npm run build)
npm test          # run the Jest test suite
npm run test:coverage
```

The server listens on `PORT` (default `3000`). Every request's response time is logged
to the console in milliseconds, e.g.:

```
POST /api/v1/orders 201 - 1.42ms
```

## Configuration

All configuration is via environment variables (see `.env.example`):

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `QUANTITY_DECIMAL_PLACES` | `3` | Decimal places share quantities are truncated to |
| `DEFAULT_STOCK_PRICE` | `100` | Fallback price used when a portfolio item omits `price` |
| `MARKET_TIMEZONE` | `America/New_York` | IANA timezone the exchange trades in |
| `MARKET_OPEN_HOUR` / `MARKET_OPEN_MINUTE` | `9` / `30` | Local session open time |
| `MARKET_CLOSE_HOUR` / `MARKET_CLOSE_MINUTE` | `16` / `0` | Local session close time |

## API

Base path: `/api/v1/orders`

### `POST /api/v1/orders`

Splits `amount` across a model portfolio and schedules the resulting order.

**Request body**

```json
{
  "orderType": "BUY",
  "amount": 100,
  "portfolio": [
    { "symbol": "AAPL", "weight": 0.6 },
    { "symbol": "TSLA", "weight": 0.4, "price": 245.10 }
  ]
}
```

| Field | Type | Notes |
|---|---|---|
| `orderType` | `"BUY" \| "SELL"` | required |
| `amount` | number > 0 | total to invest/liquidate |
| `portfolio` | array (min 1) | each item: `symbol` (string), `weight` (0 < w ≤ 1), `price` (optional number > 0) |

Portfolio weights must sum to 1 (100%), within floating-point tolerance. `price` is
optional per stock — when supplied it overrides the API's fixed `$100` default for that
stock only.

**Response `201`**

```json
{
  "id": "9ad58646-eb35-4291-8bf6-0ea2910f1932",
  "orderType": "BUY",
  "totalAmount": 100,
  "status": "SCHEDULED",
  "createdAt": "2026-07-28T07:02:34.961Z",
  "executeAt": "2026-07-28T13:30:00.000Z",
  "allocations": [
    { "symbol": "AAPL", "weight": 0.6, "price": 100, "priceSource": "DEFAULT", "amount": 60, "quantity": 0.6 },
    { "symbol": "TSLA", "weight": 0.4, "price": 245.10, "priceSource": "PROVIDED", "amount": 40, "quantity": 0.163 }
  ]
}
```

`executeAt` is "now" if the market is currently open (Mon-Fri, within the configured
session hours), otherwise the next market open.

Example (curl):

```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -d '{"orderType":"BUY","amount":100,"portfolio":[{"symbol":"AAPL","weight":0.6},{"symbol":"TSLA","weight":0.4}]}'
```

### `GET /api/v1/orders`

Returns historic orders, most recently created first. Optional query filters:
`symbol`, `orderType` (`BUY`/`SELL`), `from` / `to` (ISO 8601 timestamps, filtered on
`createdAt`).

```bash
curl "http://localhost:3000/api/v1/orders?symbol=AAPL&orderType=BUY"
```

### `GET /api/v1/orders/:id`

Returns a single order by id, or `404` if it doesn't exist.

```bash
curl http://localhost:3000/api/v1/orders/9ad58646-eb35-4291-8bf6-0ea2910f1932
```

### `GET /health`

Basic liveness check.

## Error responses

Validation and not-found errors return a consistent shape:

```json
{ "error": "BadRequestError", "message": "Validation failed", "details": [ { "path": "portfolio", "message": "portfolio weights must sum to 1 (100%)" } ] }
```

## Persistence

Orders are stored in-memory only. Restarting the process clears all data, per the
challenge's requirements.

## Dependencies

**Runtime**
- `express` — HTTP server/routing
- `zod` — request validation and type inference
- `decimal.js` — arbitrary-precision decimal math for money/share calculations (avoids
  floating-point rounding errors)
- `luxon` — timezone-aware date handling for market-hours scheduling
- `helmet`, `cors` — baseline HTTP security headers / CORS
- `dotenv` — loads `.env` into `process.env`
- order ids use Node's built-in `crypto.randomUUID()` — no extra dependency needed

**Dev**
- `typescript`, `ts-node-dev` — TypeScript compilation and hot-reload dev server
- `jest`, `ts-jest`, `supertest` — unit and HTTP integration testing

## Project structure

```
src/
  config/         env-driven configuration
  types/          shared TypeScript types
  validators/     Zod request schemas
  middleware/     response-time logging, request validation, error handling
  services/       order splitting, market schedule, in-memory order store
  controllers/     request handlers
  routes/          Express routers
  app.ts           Express app wiring
  index.ts         process entry point
tests/            Jest unit + integration tests
```

See [ANSWERS.md](./ANSWERS.md) for design rationale, assumptions, and known trade-offs.
