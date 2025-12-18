# Wallet & Transaction Management System

A NestJS-based wallet management system with double-entry bookkeeping for secure fund transfers.

## Features

- Create wallets with initial funding
- Transfer funds between wallets
- View wallet balance and transaction history
- Pagination support
- Idempotency for safe transfers
- Transaction immutability

## Tech Stack

- NestJS 11
- TypeScript
- Prisma ORM
- PostgreSQL
- Jest (testing)

## Prerequisites

- Node.js 18+
- PostgreSQL 16+

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file:
   ```env
   DATABASE_URL=postgresql://username:password@localhost:5432/wallet_db
   PORT=3000
   ```

3. Run database migrations:
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```

4. Start the application:
   ```bash
   npm run start:dev
   ```

## API Endpoints

### Create Wallet
```
POST /wallets
Body: { "name": "John Doe" }
```

### Get All Wallets (Paginated)
```
GET /wallets?page=1&limit=10
```

### Get Single Wallet
```
GET /wallets/:id
```
Returns wallet with balance and last 20 transactions.

### Transfer Funds
```
POST /wallets/:id/transfer
Headers: { "X-Idempotency-Key": "<uuid>" }
Body: {
  "recipient_id": "<uuid>",
  "amount": 1000,
  "narration": "Payment for services"
}
```

## Run Tests

```bash
npm test
```

## Database Schema

- **Wallets**: Store wallet information (id, name, timestamps)
- **Transactions**: Double-entry bookkeeping with credit/debit types
- **IdempotencyKeys**: Prevent duplicate transfers

Balance is calculated by aggregating transactions, not stored directly.

## Notes

- All wallets are created with an initial balance of 100,000
- Transactions are immutable (cannot be updated or deleted)
- Transfer operations use SERIALIZABLE isolation level
- Idempotency keys are required for transfers and expire after 24 hours

## API Documentation

[View Postman Collection](https://www.postman.com/universal-resonance-43436/workspace/public/collection/42227725-9dbd5017-a0a1-433a-ae64-f2fc87748226?action=share&creator=42227725)
