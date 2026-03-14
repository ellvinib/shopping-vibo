# Shopping Prijsvergelijker Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a web app where users create shopping lists and find the cheapest Belgian supermarket(s) to buy them.

**Architecture:** React frontend + Node/Express API monolith with BullMQ worker for scraping. PostgreSQL for data, Redis for job queue. Playwright headless Chrome scrapers per store chain.

**Tech Stack:** React 18, TypeScript, Node.js, Express, PostgreSQL, Redis, BullMQ, Playwright, Leaflet.js, Jest, Docker Compose

---

## Task 1: Project Scaffolding & Docker Setup

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `docker-compose.yml`
- Create: `server/package.json`
- Create: `server/tsconfig.json`
- Create: `server/src/index.ts`
- Create: `client/package.json`
- Create: `client/tsconfig.json`
- Create: `client/src/index.tsx`
- Create: `.gitignore`
- Create: `.env.example`

**Step 1: Initialize root monorepo**

```bash
npm init -y
```

Update `package.json`:

```json
{
  "name": "shopping-prijsvergelijker",
  "version": "0.1.0",
  "private": true,
  "workspaces": ["server", "client"],
  "scripts": {
    "dev": "concurrently \"npm run dev --workspace=server\" \"npm run dev --workspace=client\"",
    "test": "npm run test --workspace=server",
    "build": "npm run build --workspaces"
  },
  "devDependencies": {
    "concurrently": "^8.2.0"
  }
}
```

**Step 2: Create `.gitignore`**

```
node_modules/
dist/
.env
*.log
.DS_Store
```

**Step 3: Create `.env.example`**

```
DATABASE_URL=postgresql://shopping:shopping@localhost:5432/shopping
REDIS_URL=redis://localhost:6379
JWT_SECRET=change-me-in-production
PORT=3001
```

**Step 4: Create `docker-compose.yml`**

```yaml
version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: shopping
      POSTGRES_PASSWORD: shopping
      POSTGRES_DB: shopping
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

volumes:
  pgdata:
```

**Step 5: Scaffold server**

```bash
mkdir -p server/src
```

`server/package.json`:

```json
{
  "name": "server",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "jest --config jest.config.ts",
    "migrate": "knex migrate:latest",
    "migrate:make": "knex migrate:make"
  },
  "dependencies": {
    "express": "^4.18.0",
    "knex": "^3.1.0",
    "pg": "^8.12.0",
    "bullmq": "^5.12.0",
    "ioredis": "^5.4.0",
    "jsonwebtoken": "^9.0.0",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "express-rate-limit": "^7.4.0",
    "dotenv": "^16.4.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.0",
    "@types/jest": "^29.5.0",
    "@types/jsonwebtoken": "^9.0.0",
    "@types/bcryptjs": "^2.4.0",
    "@types/cors": "^2.8.0",
    "jest": "^29.7.0",
    "ts-jest": "^29.2.0",
    "tsx": "^4.19.0",
    "typescript": "^5.5.0"
  }
}
```

`server/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

`server/src/index.ts`:

```typescript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

export default app;
```

**Step 6: Scaffold client**

```bash
npx create-react-app client --template typescript
```

Or manually with Vite (recommended):

```bash
npm create vite@latest client -- --template react-ts
```

**Step 7: Start Docker services and verify**

```bash
docker compose up -d
npm install
npm run dev
```

Verify: `curl http://localhost:3001/api/health` returns `{"status":"ok",...}`

**Step 8: Commit**

```bash
git add -A
git commit -m "feat: initial project scaffolding with Docker, Express server, React client"
```

---

## Task 2: Database Schema & Migrations

**Files:**
- Create: `server/knexfile.ts`
- Create: `server/src/db/connection.ts`
- Create: `server/src/db/migrations/001_create_normalized_products.ts`
- Create: `server/src/db/migrations/002_create_store_products.ts`
- Create: `server/src/db/migrations/003_create_stores.ts`
- Create: `server/src/db/migrations/004_create_price_history.ts`
- Create: `server/src/db/migrations/005_create_users.ts`
- Create: `server/src/db/migrations/006_create_shopping_lists.ts`

**Step 1: Create knex config**

`server/knexfile.ts`:

```typescript
import type { Knex } from 'knex';
import dotenv from 'dotenv';
dotenv.config();

const config: Knex.Config = {
  client: 'pg',
  connection: process.env.DATABASE_URL,
  migrations: {
    directory: './src/db/migrations',
    extension: 'ts',
  },
  seeds: {
    directory: './src/db/seeds',
  },
};

export default config;
```

**Step 2: Create database connection module**

`server/src/db/connection.ts`:

```typescript
import knex from 'knex';
import config from '../../knexfile';

const db = knex(config);
export default db;
```

**Step 3: Write migration — normalized_products**

`server/src/db/migrations/001_create_normalized_products.ts`:

```typescript
import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('normalized_products', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.string('name').notNullable();
    table.string('category').notNullable(); // "Zuivel > Melk"
    table.jsonb('attributes').defaultTo('{}'); // {volume: "1L", vetgehalte: "3.5%"}
    table.enum('quality_tier', ['budget', 'standard', 'premium']).notNullable().defaultTo('standard');
    table.string('unit_of_measure').notNullable(); // "L", "kg", "stuks"
    table.timestamps(true, true);

    table.index(['category']);
    table.index(['name']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('normalized_products');
}
```

**Step 4: Write migration — store_products**

`server/src/db/migrations/002_create_store_products.ts`:

```typescript
import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('store_products', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('normalized_product_id').references('id').inTable('normalized_products').onDelete('CASCADE');
    table.enum('store_chain', ['colruyt', 'ah', 'delhaize', 'aldi', 'carrefour']).notNullable();
    table.string('store_product_name').notNullable();
    table.string('brand').nullable();
    table.decimal('price', 10, 2).notNullable();
    table.decimal('price_per_unit', 10, 4).nullable();
    table.decimal('promo_price', 10, 2).nullable();
    table.string('promo_description').nullable();
    table.string('image_url').nullable();
    table.string('product_url').nullable();
    table.boolean('in_stock').defaultTo(true);
    table.timestamp('last_scraped_at').defaultTo(knex.fn.now());
    table.string('ean_barcode').nullable();
    table.timestamps(true, true);

    table.index(['normalized_product_id']);
    table.index(['store_chain']);
    table.index(['ean_barcode']);
    table.unique(['store_chain', 'product_url']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('store_products');
}
```

**Step 5: Write migration — stores**

`server/src/db/migrations/003_create_stores.ts`:

```typescript
import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('stores', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.enum('chain', ['colruyt', 'ah', 'delhaize', 'aldi', 'carrefour']).notNullable();
    table.string('name').notNullable();
    table.string('address').notNullable();
    table.string('postcode').notNullable();
    table.string('city').notNullable();
    table.decimal('lat', 10, 7).notNullable();
    table.decimal('lng', 10, 7).notNullable();
    table.jsonb('opening_hours').defaultTo('{}');
    table.timestamps(true, true);

    table.index(['chain']);
    table.index(['postcode']);
    table.index(['lat', 'lng']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('stores');
}
```

**Step 6: Write migration — price_history**

`server/src/db/migrations/004_create_price_history.ts`:

```typescript
import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('price_history', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('store_product_id').references('id').inTable('store_products').onDelete('CASCADE');
    table.decimal('price', 10, 2).notNullable();
    table.timestamp('recorded_at').defaultTo(knex.fn.now());

    table.index(['store_product_id', 'recorded_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('price_history');
}
```

**Step 7: Write migration — users**

`server/src/db/migrations/005_create_users.ts`:

```typescript
import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.string('email').unique().notNullable();
    table.string('password_hash').notNullable();
    table.enum('plan', ['free', 'premium']).defaultTo('free');
    table.jsonb('preferences').defaultTo('{}'); // {max_stores: 2, preferred_chains: [...]}
    table.timestamps(true, true);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('users');
}
```

**Step 8: Write migration — shopping_lists**

`server/src/db/migrations/006_create_shopping_lists.ts`:

```typescript
import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('shopping_lists', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('user_id').nullable().references('id').inTable('users').onDelete('CASCADE');
    table.string('session_token').nullable(); // for anonymous users
    table.string('name').defaultTo('Mijn lijstje');
    table.timestamps(true, true);

    table.index(['user_id']);
    table.index(['session_token']);
  });

  await knex.schema.createTable('shopping_list_items', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.uuid('shopping_list_id').references('id').inTable('shopping_lists').onDelete('CASCADE');
    table.uuid('normalized_product_id').references('id').inTable('normalized_products').onDelete('CASCADE');
    table.integer('quantity').defaultTo(1);
    table.integer('sort_order').defaultTo(0);
    table.timestamps(true, true);

    table.index(['shopping_list_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('shopping_list_items');
  await knex.schema.dropTableIfExists('shopping_lists');
}
```

**Step 9: Run migrations**

```bash
cd server && npx knex migrate:latest --knexfile knexfile.ts
```

Expected: All 6 migrations run successfully.

**Step 10: Commit**

```bash
git add -A
git commit -m "feat: add database schema with all migrations (products, stores, users, lists)"
```

---

## Task 3: Product Search API

**Files:**
- Create: `server/src/routes/products.ts`
- Create: `server/src/services/productService.ts`
- Create: `server/tests/services/productService.test.ts`
- Create: `server/tests/routes/products.test.ts`
- Modify: `server/src/index.ts` (register routes)

**Step 1: Write failing test for product search service**

`server/tests/services/productService.test.ts`:

```typescript
import { ProductService } from '../../src/services/productService';

describe('ProductService', () => {
  describe('search', () => {
    it('should return products matching search query', async () => {
      const service = new ProductService(mockDb);
      const results = await service.search('melk');
      expect(results).toBeInstanceOf(Array);
      expect(results[0]).toHaveProperty('name');
      expect(results[0]).toHaveProperty('category');
    });

    it('should return empty array for no matches', async () => {
      const service = new ProductService(mockDb);
      const results = await service.search('xyznonexistent');
      expect(results).toEqual([]);
    });

    it('should limit results to 20 by default', async () => {
      const service = new ProductService(mockDb);
      const results = await service.search('a');
      expect(results.length).toBeLessThanOrEqual(20);
    });
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd server && npm test -- --testPathPattern=productService
```

Expected: FAIL

**Step 3: Implement ProductService**

`server/src/services/productService.ts`:

```typescript
import { Knex } from 'knex';

export interface NormalizedProduct {
  id: string;
  name: string;
  category: string;
  attributes: Record<string, string>;
  quality_tier: 'budget' | 'standard' | 'premium';
  unit_of_measure: string;
}

export class ProductService {
  constructor(private db: Knex) {}

  async search(query: string, limit = 20): Promise<NormalizedProduct[]> {
    return this.db('normalized_products')
      .whereILike('name', `%${query}%`)
      .orWhereILike('category', `%${query}%`)
      .limit(limit)
      .orderBy('name');
  }

  async getById(id: string): Promise<NormalizedProduct | undefined> {
    return this.db('normalized_products').where({ id }).first();
  }

  async getPricesForProduct(productId: string) {
    return this.db('store_products')
      .where({ normalized_product_id: productId, in_stock: true })
      .orderBy('price', 'asc');
  }

  async getPriceHistory(productId: string, days = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    return this.db('price_history')
      .join('store_products', 'store_products.id', 'price_history.store_product_id')
      .where('store_products.normalized_product_id', productId)
      .where('price_history.recorded_at', '>=', since)
      .select('price_history.*', 'store_products.store_chain')
      .orderBy('price_history.recorded_at');
  }
}
```

**Step 4: Run test to verify it passes**

```bash
cd server && npm test -- --testPathPattern=productService
```

Expected: PASS

**Step 5: Create products route**

`server/src/routes/products.ts`:

```typescript
import { Router } from 'express';
import { ProductService } from '../services/productService';
import db from '../db/connection';

const router = Router();
const productService = new ProductService(db);

router.get('/search', async (req, res) => {
  try {
    const query = req.query.q as string;
    if (!query || query.length < 2) {
      return res.json([]);
    }
    const results = await productService.search(query);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const product = await productService.getById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    const prices = await productService.getPricesForProduct(req.params.id);
    res.json({ ...product, prices });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/price-history', async (req, res) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const history = await productService.getPriceHistory(req.params.id, days);
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
```

**Step 6: Register route in index.ts**

Add to `server/src/index.ts`:

```typescript
import productRoutes from './routes/products';
app.use('/api/products', productRoutes);
```

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: add product search API with service layer and tests"
```

---

## Task 4: Shopping List API

**Files:**
- Create: `server/src/routes/shoppingList.ts`
- Create: `server/src/services/shoppingListService.ts`
- Create: `server/tests/services/shoppingListService.test.ts`
- Modify: `server/src/index.ts` (register routes)

**Step 1: Write failing test for shopping list service**

`server/tests/services/shoppingListService.test.ts`:

```typescript
import { ShoppingListService } from '../../src/services/shoppingListService';

describe('ShoppingListService', () => {
  it('should create a new list with session token', async () => {
    const service = new ShoppingListService(mockDb);
    const list = await service.create({ sessionToken: 'abc123' });
    expect(list).toHaveProperty('id');
    expect(list.session_token).toBe('abc123');
  });

  it('should add items to a list', async () => {
    const service = new ShoppingListService(mockDb);
    const list = await service.create({ sessionToken: 'abc123' });
    const item = await service.addItem(list.id, { productId: 'prod-1', quantity: 2 });
    expect(item.quantity).toBe(2);
  });

  it('should remove items from a list', async () => {
    const service = new ShoppingListService(mockDb);
    await service.removeItem('list-1', 'item-1');
    const items = await service.getItems('list-1');
    expect(items.find(i => i.id === 'item-1')).toBeUndefined();
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd server && npm test -- --testPathPattern=shoppingListService
```

**Step 3: Implement ShoppingListService**

`server/src/services/shoppingListService.ts`:

```typescript
import { Knex } from 'knex';

export class ShoppingListService {
  constructor(private db: Knex) {}

  async create(opts: { userId?: string; sessionToken?: string; name?: string }) {
    const [list] = await this.db('shopping_lists')
      .insert({
        user_id: opts.userId || null,
        session_token: opts.sessionToken || null,
        name: opts.name || 'Mijn lijstje',
      })
      .returning('*');
    return list;
  }

  async getById(id: string) {
    return this.db('shopping_lists').where({ id }).first();
  }

  async getItems(listId: string) {
    return this.db('shopping_list_items')
      .join('normalized_products', 'normalized_products.id', 'shopping_list_items.normalized_product_id')
      .where('shopping_list_items.shopping_list_id', listId)
      .select('shopping_list_items.*', 'normalized_products.name', 'normalized_products.category', 'normalized_products.unit_of_measure')
      .orderBy('shopping_list_items.sort_order');
  }

  async addItem(listId: string, item: { productId: string; quantity: number }) {
    const [created] = await this.db('shopping_list_items')
      .insert({
        shopping_list_id: listId,
        normalized_product_id: item.productId,
        quantity: item.quantity,
      })
      .returning('*');
    return created;
  }

  async updateItem(listId: string, itemId: string, updates: { quantity?: number; sort_order?: number }) {
    const [updated] = await this.db('shopping_list_items')
      .where({ id: itemId, shopping_list_id: listId })
      .update(updates)
      .returning('*');
    return updated;
  }

  async removeItem(listId: string, itemId: string) {
    await this.db('shopping_list_items')
      .where({ id: itemId, shopping_list_id: listId })
      .delete();
  }
}
```

**Step 4: Create route and register**

`server/src/routes/shoppingList.ts`:

```typescript
import { Router } from 'express';
import { ShoppingListService } from '../services/shoppingListService';
import db from '../db/connection';

const router = Router();
const listService = new ShoppingListService(db);

router.post('/', async (req, res) => {
  try {
    const list = await listService.create(req.body);
    res.status(201).json(list);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const list = await listService.getById(req.params.id);
    if (!list) return res.status(404).json({ error: 'List not found' });
    const items = await listService.getItems(req.params.id);
    res.json({ ...list, items });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id/items', async (req, res) => {
  try {
    const item = await listService.addItem(req.params.id, req.body);
    res.status(201).json(item);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id/items/:itemId', async (req, res) => {
  try {
    await listService.removeItem(req.params.id, req.params.itemId);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
```

Register in `server/src/index.ts`:

```typescript
import shoppingListRoutes from './routes/shoppingList';
app.use('/api/shopping-list', shoppingListRoutes);
```

**Step 5: Run tests, verify pass**

```bash
cd server && npm test
```

**Step 6: Commit**

```bash
git add -A
git commit -m "feat: add shopping list API with CRUD operations"
```

---

## Task 5: Optimization Engine

**Files:**
- Create: `server/src/services/optimizationService.ts`
- Create: `server/tests/services/optimizationService.test.ts`
- Create: `server/src/routes/optimize.ts`

**Step 1: Write failing tests for optimization**

`server/tests/services/optimizationService.test.ts`:

```typescript
import { OptimizationService, OptimizeMode } from '../../src/services/optimizationService';

const mockPrices = [
  // Product 1: Volle melk
  { normalized_product_id: 'p1', store_chain: 'colruyt', price: 1.09, store_product_name: 'Boni volle melk' },
  { normalized_product_id: 'p1', store_chain: 'ah', price: 1.19, store_product_name: 'AH volle melk' },
  { normalized_product_id: 'p1', store_chain: 'aldi', price: 0.99, store_product_name: 'Milsani volle melk' },
  // Product 2: Pasta
  { normalized_product_id: 'p2', store_chain: 'colruyt', price: 1.29, store_product_name: 'Boni penne' },
  { normalized_product_id: 'p2', store_chain: 'ah', price: 0.89, store_product_name: 'AH penne' },
  { normalized_product_id: 'p2', store_chain: 'aldi', price: 1.15, store_product_name: 'Cucina penne' },
  // Product 3: Kipfilet
  { normalized_product_id: 'p3', store_chain: 'colruyt', price: 7.99, store_product_name: 'Kipfilet' },
  { normalized_product_id: 'p3', store_chain: 'ah', price: 8.49, store_product_name: 'AH kipfilet' },
  { normalized_product_id: 'p3', store_chain: 'aldi', price: 7.49, store_product_name: 'Aldi kipfilet' },
];

describe('OptimizationService', () => {
  describe('single store mode', () => {
    it('should find the cheapest single store', () => {
      const service = new OptimizationService();
      const result = service.optimize(mockPrices, { mode: 'single_store' });
      expect(result.best_combination.stores).toHaveLength(1);
      expect(result.best_combination.total_price).toBeLessThanOrEqual(
        result.alternatives[0]?.total_price ?? Infinity
      );
    });
  });

  describe('max stores mode', () => {
    it('should find cheapest combo with max 2 stores', () => {
      const service = new OptimizationService();
      const result = service.optimize(mockPrices, { mode: 'max_stores', maxStores: 2 });
      expect(result.best_combination.stores.length).toBeLessThanOrEqual(2);
      expect(result.best_combination.total_price).toBeLessThanOrEqual(
        // Should be <= single store price
        service.optimize(mockPrices, { mode: 'single_store' }).best_combination.total_price
      );
    });
  });

  describe('selected stores mode', () => {
    it('should optimize over selected stores only', () => {
      const service = new OptimizationService();
      const result = service.optimize(mockPrices, {
        mode: 'selected_stores',
        selectedStores: ['colruyt', 'ah'],
      });
      result.best_combination.stores.forEach((s) => {
        expect(['colruyt', 'ah']).toContain(s.store_chain);
      });
    });
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd server && npm test -- --testPathPattern=optimizationService
```

**Step 3: Implement OptimizationService**

`server/src/services/optimizationService.ts`:

```typescript
export type StoreChain = 'colruyt' | 'ah' | 'delhaize' | 'aldi' | 'carrefour';

export interface PriceEntry {
  normalized_product_id: string;
  store_chain: StoreChain;
  price: number;
  store_product_name: string;
}

export interface OptimizeOptions {
  mode: 'single_store' | 'max_stores' | 'selected_stores';
  maxStores?: number;
  selectedStores?: string[];
}

export interface StoreAllocation {
  store_chain: string;
  items: { product_id: string; product_name: string; price: number }[];
  subtotal: number;
}

export interface OptimizeResult {
  mode: string;
  best_combination: {
    total_price: number;
    savings_vs_most_expensive: number;
    stores: StoreAllocation[];
  };
  alternatives: {
    total_price: number;
    stores: StoreAllocation[];
  }[];
}

export class OptimizationService {
  optimize(prices: PriceEntry[], options: OptimizeOptions): OptimizeResult {
    const productIds = [...new Set(prices.map((p) => p.normalized_product_id))];
    const chains = [...new Set(prices.map((p) => p.store_chain))];

    switch (options.mode) {
      case 'single_store':
        return this.optimizeSingleStore(prices, productIds, chains);
      case 'max_stores':
        return this.optimizeMaxStores(prices, productIds, chains, options.maxStores || 2);
      case 'selected_stores':
        return this.optimizeSelectedStores(prices, productIds, options.selectedStores || []);
      default:
        throw new Error(`Unknown mode: ${options.mode}`);
    }
  }

  private optimizeSingleStore(prices: PriceEntry[], productIds: string[], chains: string[]): OptimizeResult {
    const storeResults = chains.map((chain) => {
      const items = productIds.map((pid) => {
        const entry = prices.find((p) => p.normalized_product_id === pid && p.store_chain === chain);
        return entry
          ? { product_id: pid, product_name: entry.store_product_name, price: entry.price }
          : null;
      }).filter(Boolean) as { product_id: string; product_name: string; price: number }[];

      const subtotal = items.reduce((sum, i) => sum + i.price, 0);
      return { store_chain: chain, items, subtotal };
    });

    storeResults.sort((a, b) => a.subtotal - b.subtotal);
    const best = storeResults[0];
    const worst = storeResults[storeResults.length - 1];

    return {
      mode: 'single_store',
      best_combination: {
        total_price: Math.round(best.subtotal * 100) / 100,
        savings_vs_most_expensive: Math.round((worst.subtotal - best.subtotal) * 100) / 100,
        stores: [best],
      },
      alternatives: storeResults.slice(1).map((s) => ({
        total_price: Math.round(s.subtotal * 100) / 100,
        stores: [s],
      })),
    };
  }

  private optimizeMaxStores(prices: PriceEntry[], productIds: string[], chains: string[], maxStores: number): OptimizeResult {
    const combos = this.getCombinations(chains, maxStores);
    const results = combos.map((combo) => this.calculateComboPrice(prices, productIds, combo));
    results.sort((a, b) => a.total_price - b.total_price);

    const best = results[0];
    const singleStoreResult = this.optimizeSingleStore(prices, productIds, chains);
    const worst = singleStoreResult.alternatives[singleStoreResult.alternatives.length - 1] || singleStoreResult.best_combination;

    return {
      mode: 'max_stores',
      best_combination: {
        ...best,
        savings_vs_most_expensive: Math.round((worst.total_price - best.total_price) * 100) / 100,
      },
      alternatives: results.slice(1, 5),
    };
  }

  private optimizeSelectedStores(prices: PriceEntry[], productIds: string[], selectedStores: string[]): OptimizeResult {
    const filteredPrices = prices.filter((p) => selectedStores.includes(p.store_chain));
    const result = this.calculateComboPrice(filteredPrices, productIds, selectedStores);

    return {
      mode: 'selected_stores',
      best_combination: {
        ...result,
        savings_vs_most_expensive: 0,
      },
      alternatives: [],
    };
  }

  private calculateComboPrice(prices: PriceEntry[], productIds: string[], stores: string[]) {
    const storeAllocations: Record<string, StoreAllocation> = {};
    stores.forEach((s) => {
      storeAllocations[s] = { store_chain: s, items: [], subtotal: 0 };
    });

    productIds.forEach((pid) => {
      const options = prices
        .filter((p) => p.normalized_product_id === pid && stores.includes(p.store_chain))
        .sort((a, b) => a.price - b.price);

      if (options.length > 0) {
        const cheapest = options[0];
        storeAllocations[cheapest.store_chain].items.push({
          product_id: pid,
          product_name: cheapest.store_product_name,
          price: cheapest.price,
        });
        storeAllocations[cheapest.store_chain].subtotal += cheapest.price;
      }
    });

    const activeStores = Object.values(storeAllocations).filter((s) => s.items.length > 0);
    const total = activeStores.reduce((sum, s) => sum + s.subtotal, 0);

    return {
      total_price: Math.round(total * 100) / 100,
      stores: activeStores,
    };
  }

  private getCombinations(arr: string[], maxSize: number): string[][] {
    const results: string[][] = [];
    for (let size = 1; size <= Math.min(maxSize, arr.length); size++) {
      this.combine(arr, size, 0, [], results);
    }
    return results;
  }

  private combine(arr: string[], size: number, start: number, current: string[], results: string[][]) {
    if (current.length === size) {
      results.push([...current]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      current.push(arr[i]);
      this.combine(arr, size, i + 1, current, results);
      current.pop();
    }
  }
}
```

**Step 4: Run tests, verify pass**

```bash
cd server && npm test -- --testPathPattern=optimizationService
```

Expected: PASS

**Step 5: Create optimize route**

Add optimization endpoint to `server/src/routes/shoppingList.ts`:

```typescript
import { OptimizationService } from '../services/optimizationService';

const optimizationService = new OptimizationService();

router.get('/:id/optimize', async (req, res) => {
  try {
    const items = await listService.getItems(req.params.id);
    if (items.length === 0) {
      return res.status(400).json({ error: 'Shopping list is empty' });
    }

    const productIds = items.map((i) => i.normalized_product_id);
    const prices = await db('store_products')
      .whereIn('normalized_product_id', productIds)
      .where('in_stock', true);

    const mode = req.query.mode as string || 'single_store';
    const maxStores = parseInt(req.query.max_stores as string) || 2;
    const selectedStores = req.query.stores ? (req.query.stores as string).split(',') : undefined;

    const result = optimizationService.optimize(prices, {
      mode: mode as any,
      maxStores,
      selectedStores,
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});
```

**Step 6: Commit**

```bash
git add -A
git commit -m "feat: add optimization engine with single/multi/route store modes"
```

---

## Task 6: Scraper Framework + Colruyt Scraper

**Files:**
- Create: `server/src/scrapers/baseScraper.ts`
- Create: `server/src/scrapers/colruytScraper.ts`
- Create: `server/src/scrapers/scraperManager.ts`
- Create: `server/tests/scrapers/colruytScraper.test.ts`
- Create: `server/tests/scrapers/fixtures/colruyt-sample.html`

**Step 1: Create base scraper interface**

`server/src/scrapers/baseScraper.ts`:

```typescript
import { Browser, Page } from 'playwright';

export interface ScrapedProduct {
  store_product_name: string;
  brand: string | null;
  price: number;
  price_per_unit: number | null;
  promo_price: number | null;
  promo_description: string | null;
  image_url: string | null;
  product_url: string;
  ean_barcode: string | null;
  category: string;
}

export interface ScrapedStore {
  name: string;
  address: string;
  postcode: string;
  city: string;
  lat: number;
  lng: number;
  opening_hours: Record<string, string>;
}

export abstract class BaseScraper {
  protected browser: Browser | null = null;
  abstract readonly chain: string;
  abstract readonly baseUrl: string;
  abstract readonly rateLimit: number; // ms between requests

  abstract scrapeCategories(page: Page): Promise<string[]>;
  abstract scrapeProducts(page: Page, categoryUrl: string): Promise<ScrapedProduct[]>;
  abstract scrapeStores(page: Page): Promise<ScrapedStore[]>;

  protected async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  protected async navigateWithRetry(page: Page, url: string, retries = 3): Promise<void> {
    for (let i = 0; i < retries; i++) {
      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
        return;
      } catch (error) {
        if (i === retries - 1) throw error;
        await this.delay(2000 * (i + 1));
      }
    }
  }
}
```

**Step 2: Implement Colruyt scraper**

`server/src/scrapers/colruytScraper.ts`:

```typescript
import { Page } from 'playwright';
import { BaseScraper, ScrapedProduct, ScrapedStore } from './baseScraper';

export class ColruytScraper extends BaseScraper {
  readonly chain = 'colruyt';
  readonly baseUrl = 'https://www.colruyt.be';
  readonly rateLimit = 2000; // 2 seconds between requests

  async scrapeCategories(page: Page): Promise<string[]> {
    await this.navigateWithRetry(page, `${this.baseUrl}/nl/producten/alle-categorieen`);
    await this.delay(this.rateLimit);

    const categories = await page.$$eval('a[href*="/nl/producten/alle-categorieen/"]', (links) =>
      links
        .map((a) => (a as HTMLAnchorElement).href)
        .filter((href) => href.split('/').length > 6) // subcategories only
    );

    return [...new Set(categories)];
  }

  async scrapeProducts(page: Page, categoryUrl: string): Promise<ScrapedProduct[]> {
    const products: ScrapedProduct[] = [];
    let currentPage = 1;
    let hasMore = true;

    while (hasMore) {
      const url = `${categoryUrl}?page=${currentPage}`;
      await this.navigateWithRetry(page, url);
      await this.delay(this.rateLimit);

      const pageProducts = await page.$$eval('[data-testid="product-card"], .product-card', (cards) =>
        cards.map((card) => {
          const name = card.querySelector('.product-name, h2, h3')?.textContent?.trim() || '';
          const priceEl = card.querySelector('.product-price, .price');
          const priceText = priceEl?.textContent?.trim() || '0';
          const price = parseFloat(priceText.replace(',', '.').replace(/[^0-9.]/g, ''));
          const image = card.querySelector('img')?.getAttribute('src') || null;
          const link = card.querySelector('a')?.getAttribute('href') || '';
          const unitPrice = card.querySelector('.unit-price')?.textContent?.trim() || null;

          return {
            store_product_name: name,
            brand: null, // parse from name later
            price: isNaN(price) ? 0 : price,
            price_per_unit: unitPrice ? parseFloat(unitPrice.replace(',', '.').replace(/[^0-9.]/g, '')) : null,
            promo_price: null,
            promo_description: null,
            image_url: image,
            product_url: link,
            ean_barcode: null,
            category: '',
          };
        })
      );

      products.push(...pageProducts);

      // Check if there's a next page
      const nextButton = await page.$('a[rel="next"], .pagination-next:not(.disabled)');
      hasMore = nextButton !== null && pageProducts.length > 0;
      currentPage++;
    }

    return products;
  }

  async scrapeStores(page: Page): Promise<ScrapedStore[]> {
    await this.navigateWithRetry(page, `${this.baseUrl}/nl/winkelzoeker`);
    await this.delay(this.rateLimit);

    // Colruyt store locator - implementation depends on actual page structure
    const stores = await page.$$eval('.store-item, [data-store]', (items) =>
      items.map((item) => ({
        name: item.querySelector('.store-name')?.textContent?.trim() || '',
        address: item.querySelector('.store-address')?.textContent?.trim() || '',
        postcode: item.getAttribute('data-postcode') || '',
        city: item.querySelector('.store-city')?.textContent?.trim() || '',
        lat: parseFloat(item.getAttribute('data-lat') || '0'),
        lng: parseFloat(item.getAttribute('data-lng') || '0'),
        opening_hours: {},
      }))
    );

    return stores;
  }
}
```

**Step 3: Create scraper manager**

`server/src/scrapers/scraperManager.ts`:

```typescript
import { chromium, Browser } from 'playwright';
import { BaseScraper, ScrapedProduct } from './baseScraper';
import { ColruytScraper } from './colruytScraper';
import db from '../db/connection';

export class ScraperManager {
  private scrapers: BaseScraper[] = [
    new ColruytScraper(),
    // new AhScraper(),
    // new DelhaizeScraper(),
    // new AldiScraper(),
    // new CarrefourScraper(),
  ];

  async runAll(): Promise<void> {
    const browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox'],
    });

    try {
      for (const scraper of this.scrapers) {
        await this.runScraper(browser, scraper);
      }
    } finally {
      await browser.close();
    }
  }

  private async runScraper(browser: Browser, scraper: BaseScraper): Promise<void> {
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      locale: 'nl-BE',
    });

    const page = await context.newPage();

    try {
      console.log(`[${scraper.chain}] Starting scrape...`);
      const categories = await scraper.scrapeCategories(page);
      console.log(`[${scraper.chain}] Found ${categories.length} categories`);

      let totalProducts = 0;
      for (const categoryUrl of categories) {
        const products = await scraper.scrapeProducts(page, categoryUrl);
        await this.upsertProducts(scraper.chain, products, categoryUrl);
        totalProducts += products.length;
        console.log(`[${scraper.chain}] Scraped ${products.length} products from ${categoryUrl}`);
      }

      console.log(`[${scraper.chain}] Total: ${totalProducts} products`);
    } catch (error) {
      console.error(`[${scraper.chain}] Scrape failed:`, error);
    } finally {
      await context.close();
    }
  }

  private async upsertProducts(chain: string, products: ScrapedProduct[], categoryUrl: string): Promise<void> {
    for (const product of products) {
      if (!product.store_product_name || product.price === 0) continue;

      const existing = await db('store_products')
        .where({ store_chain: chain, product_url: product.product_url })
        .first();

      if (existing) {
        // Log price change to history
        if (existing.price !== product.price) {
          await db('price_history').insert({
            store_product_id: existing.id,
            price: product.price,
          });
        }

        await db('store_products')
          .where({ id: existing.id })
          .update({
            price: product.price,
            price_per_unit: product.price_per_unit,
            promo_price: product.promo_price,
            promo_description: product.promo_description,
            image_url: product.image_url,
            in_stock: true,
            last_scraped_at: new Date(),
          });
      } else {
        await db('store_products').insert({
          store_chain: chain,
          store_product_name: product.store_product_name,
          brand: product.brand,
          price: product.price,
          price_per_unit: product.price_per_unit,
          promo_price: product.promo_price,
          promo_description: product.promo_description,
          image_url: product.image_url,
          product_url: product.product_url,
          ean_barcode: product.ean_barcode,
          in_stock: true,
        });
      }
    }
  }
}
```

**Step 4: Write snapshot test for Colruyt scraper**

Save a sample Colruyt product page HTML to `server/tests/scrapers/fixtures/colruyt-sample.html` and write tests that parse it. This ensures the scraper detects site structure changes.

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: add scraper framework with Colruyt scraper implementation"
```

---

## Task 7: Remaining Scrapers (AH, Delhaize, Aldi, Carrefour)

**Files:**
- Create: `server/src/scrapers/ahScraper.ts`
- Create: `server/src/scrapers/delhaizeScraper.ts`
- Create: `server/src/scrapers/aldiScraper.ts`
- Create: `server/src/scrapers/carrefourScraper.ts`
- Create: `server/tests/scrapers/fixtures/` (sample HTML per winkel)

Each scraper follows the same pattern as ColruytScraper but with site-specific selectors. Implement one at a time, test with snapshot fixtures, commit individually.

**Step 1:** Implement AH scraper → test → commit
**Step 2:** Implement Delhaize scraper → test → commit
**Step 3:** Implement Aldi scraper → test → commit
**Step 4:** Implement Carrefour scraper (headless Chrome essential here) → test → commit
**Step 5:** Register all scrapers in ScraperManager → commit

---

## Task 8: BullMQ Job Queue for Scheduled Scraping

**Files:**
- Create: `server/src/jobs/scrapeQueue.ts`
- Create: `server/src/jobs/scrapeWorker.ts`
- Create: `server/src/jobs/scheduler.ts`
- Modify: `server/src/index.ts` (start worker)

**Step 1: Create scrape queue**

`server/src/jobs/scrapeQueue.ts`:

```typescript
import { Queue } from 'bullmq';
import IORedis from 'ioredis';

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

export const scrapeQueue = new Queue('scraping', { connection });
```

**Step 2: Create scrape worker**

`server/src/jobs/scrapeWorker.ts`:

```typescript
import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { ScraperManager } from '../scrapers/scraperManager';

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

const scraperManager = new ScraperManager();

const worker = new Worker(
  'scraping',
  async (job: Job) => {
    console.log(`Processing scrape job: ${job.name}`);
    await scraperManager.runAll();
    console.log('Scrape complete');
  },
  {
    connection,
    concurrency: 1,
  }
);

worker.on('completed', (job) => console.log(`Job ${job.id} completed`));
worker.on('failed', (job, err) => console.error(`Job ${job?.id} failed:`, err));

export default worker;
```

**Step 3: Create scheduler**

`server/src/jobs/scheduler.ts`:

```typescript
import { scrapeQueue } from './scrapeQueue';

export async function scheduleJobs() {
  // Daily scrape at 02:00
  await scrapeQueue.add(
    'daily-scrape',
    {},
    {
      repeat: { pattern: '0 2 * * *' }, // cron: daily at 02:00
      removeOnComplete: 10,
      removeOnFail: 50,
    }
  );

  console.log('Scheduled daily scrape job at 02:00');
}
```

**Step 4: Wire up in index.ts**

Add to `server/src/index.ts`:

```typescript
import { scheduleJobs } from './jobs/scheduler';
import './jobs/scrapeWorker';

scheduleJobs().catch(console.error);
```

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: add BullMQ scheduled scraping with daily cron job"
```

---

## Task 9: Stores API + Nearby Search

**Files:**
- Create: `server/src/routes/stores.ts`
- Create: `server/src/services/storeService.ts`
- Create: `server/tests/services/storeService.test.ts`

**Step 1: Write failing test**

```typescript
describe('StoreService', () => {
  it('should find stores within radius of coordinates', async () => {
    const service = new StoreService(mockDb);
    const stores = await service.findNearby(50.8503, 4.3517, 10); // Brussels, 10km
    expect(stores).toBeInstanceOf(Array);
    stores.forEach((s) => {
      expect(s).toHaveProperty('distance_km');
    });
  });
});
```

**Step 2: Implement StoreService with Haversine distance**

`server/src/services/storeService.ts`:

```typescript
import { Knex } from 'knex';

export class StoreService {
  constructor(private db: Knex) {}

  async findNearby(lat: number, lng: number, radiusKm: number) {
    // Haversine formula in SQL
    const stores = await this.db('stores')
      .select('*')
      .select(
        this.db.raw(`
          (6371 * acos(
            cos(radians(?)) * cos(radians(lat)) *
            cos(radians(lng) - radians(?)) +
            sin(radians(?)) * sin(radians(lat))
          )) AS distance_km
        `, [lat, lng, lat])
      )
      .having('distance_km', '<=', radiusKm)
      .orderBy('distance_km');

    return stores;
  }

  async getById(id: string) {
    return this.db('stores').where({ id }).first();
  }

  async getByChain(chain: string) {
    return this.db('stores').where({ chain }).orderBy('name');
  }
}
```

**Step 3: Create route, register, test, commit**

```bash
git add -A
git commit -m "feat: add stores API with Haversine nearby search"
```

---

## Task 10: Auth API (JWT + Anonymous Sessions)

**Files:**
- Create: `server/src/routes/auth.ts`
- Create: `server/src/services/authService.ts`
- Create: `server/src/middleware/auth.ts`
- Create: `server/tests/services/authService.test.ts`

**Step 1: Write failing tests**

```typescript
describe('AuthService', () => {
  it('should register a new user', async () => {
    const service = new AuthService(mockDb);
    const user = await service.register('test@example.com', 'password123');
    expect(user).toHaveProperty('id');
    expect(user.email).toBe('test@example.com');
    expect(user).not.toHaveProperty('password_hash');
  });

  it('should login with correct credentials', async () => {
    const service = new AuthService(mockDb);
    const tokens = await service.login('test@example.com', 'password123');
    expect(tokens).toHaveProperty('accessToken');
    expect(tokens).toHaveProperty('refreshToken');
  });

  it('should reject wrong password', async () => {
    const service = new AuthService(mockDb);
    await expect(service.login('test@example.com', 'wrong')).rejects.toThrow();
  });
});
```

**Step 2: Implement auth service, middleware, routes**

**Step 3: Test, commit**

```bash
git add -A
git commit -m "feat: add JWT auth with registration, login, anonymous sessions"
```

---

## Task 11: React Frontend — Core Layout & Routing

**Files:**
- Modify: `client/src/App.tsx`
- Create: `client/src/pages/HomePage.tsx`
- Create: `client/src/pages/SearchPage.tsx`
- Create: `client/src/pages/ListPage.tsx`
- Create: `client/src/pages/OptimizePage.tsx`
- Create: `client/src/pages/StoresPage.tsx`
- Create: `client/src/pages/ProductPage.tsx`
- Create: `client/src/pages/LoginPage.tsx`
- Create: `client/src/components/Layout.tsx`
- Create: `client/src/components/Navbar.tsx`

**Step 1: Install dependencies**

```bash
cd client && npm install react-router-dom @tanstack/react-query axios leaflet react-leaflet
npm install -D @types/leaflet
```

**Step 2: Set up routing in App.tsx**

```tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import SearchPage from './pages/SearchPage';
import ListPage from './pages/ListPage';
import OptimizePage from './pages/OptimizePage';
import StoresPage from './pages/StoresPage';

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/list" element={<ListPage />} />
            <Route path="/list/optimize" element={<OptimizePage />} />
            <Route path="/stores" element={<StoresPage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
```

**Step 3: Implement pages one by one, commit per page**

---

## Task 12: Search with Autocomplete

**Files:**
- Create: `client/src/components/SearchBar.tsx`
- Create: `client/src/hooks/useProductSearch.ts`
- Create: `client/src/api/products.ts`

**Step 1: Create API client**

`client/src/api/products.ts`:

```typescript
import axios from 'axios';

const API = axios.create({ baseURL: '/api' });

export const searchProducts = (query: string) =>
  API.get(`/products/search?q=${encodeURIComponent(query)}`).then((r) => r.data);

export const getProduct = (id: string) =>
  API.get(`/products/${id}`).then((r) => r.data);
```

**Step 2: Create debounced search hook**

```typescript
import { useState, useEffect } from 'react';
import { searchProducts } from '../api/products';

export function useProductSearch(query: string) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (query.length < 2) { setResults([]); return; }
    const timeout = setTimeout(async () => {
      setLoading(true);
      const data = await searchProducts(query);
      setResults(data);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timeout);
  }, [query]);

  return { results, loading };
}
```

**Step 3: Build SearchBar component with dropdown**

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: add search bar with autocomplete and debounced API calls"
```

---

## Task 13: Shopping List UI

**Files:**
- Create: `client/src/components/ShoppingList.tsx`
- Create: `client/src/hooks/useShoppingList.ts`
- Create: `client/src/api/shoppingList.ts`
- Create: `client/src/context/ShoppingListContext.tsx`

Implement shopping list with:
- Add/remove items
- Adjust quantities
- Drag & drop reorder
- Local storage for anonymous sessions
- Sync with API when online

**Commit per major piece of functionality.**

---

## Task 14: Optimization Results Page

**Files:**
- Create: `client/src/components/OptimizationResults.tsx`
- Create: `client/src/components/ModeSelector.tsx`
- Create: `client/src/components/StoreBreakdown.tsx`
- Create: `client/src/components/SavingsWidget.tsx`

Implement:
- Mode selector (1 winkel / max X / route)
- Results display per store with items + subtotals
- Savings comparison widget
- Link to map view for route mode

**Commit per component.**

---

## Task 15: Interactive Map (Leaflet)

**Files:**
- Create: `client/src/components/StoreMap.tsx`
- Create: `client/src/hooks/useNearbyStores.ts`

```tsx
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';

const storeColors = {
  colruyt: '#00843D',
  ah: '#00ADE6',
  delhaize: '#E31837',
  aldi: '#00005F',
  carrefour: '#004E9A',
};

function StoreMap({ stores, selectedStores, onStoreSelect }) {
  return (
    <MapContainer center={[50.85, 4.35]} zoom={12} style={{ height: '400px' }}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {stores.map((store) => (
        <Marker
          key={store.id}
          position={[store.lat, store.lng]}
          eventHandlers={{ click: () => onStoreSelect(store) }}
        >
          <Popup>{store.name} - {store.chain}</Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
```

**Commit:**

```bash
git add -A
git commit -m "feat: add interactive store map with Leaflet and OpenStreetMap"
```

---

## Task 16: Product Matching Pipeline

**Files:**
- Create: `server/src/services/matchingService.ts`
- Create: `server/tests/services/matchingService.test.ts`

This is the pipeline that links scraped StoreProducts to NormalizedProducts:

1. Try EAN barcode match
2. Try category + attributes + unit fuzzy match
3. Flag unmatched products for manual review

**Step 1: Write tests**

```typescript
describe('MatchingService', () => {
  it('should match by EAN barcode', async () => {
    const match = await service.matchProduct({
      ean_barcode: '5400141234567',
      store_product_name: 'Boni volle melk 1L',
      category: 'zuivel',
    });
    expect(match?.id).toBe('known-product-id');
  });

  it('should fuzzy match by category and attributes', async () => {
    const match = await service.matchProduct({
      ean_barcode: null,
      store_product_name: 'AH Huismerk volle melk 1L',
      category: 'zuivel > melk',
    });
    expect(match?.name).toBe('Volle melk');
    expect(match?.unit_of_measure).toBe('L');
  });
});
```

**Step 2: Implement, test, commit**

```bash
git add -A
git commit -m "feat: add product matching pipeline (EAN, fuzzy, manual review)"
```

---

## Task 17: PWA Setup

**Files:**
- Create: `client/public/manifest.json`
- Create: `client/src/service-worker.ts`

Minimal PWA config for offline shopping list access and homescreen install.

**Commit:**

```bash
git add -A
git commit -m "feat: add PWA manifest and service worker for offline list access"
```

---

## Task 18: Freemium & Stripe Integration (Fase 2)

**Files:**
- Create: `server/src/routes/billing.ts`
- Create: `client/src/pages/PricingPage.tsx`

Basic Stripe Checkout integration for premium subscriptions. Gate premium features (price history, unlimited lists, no ads) behind plan check.

---

## Task 19: Ad Integration

**Files:**
- Create: `client/src/components/AdBanner.tsx`

Google AdSense banners on search results and optimization page. Hidden for premium users.

---

## Task 20: E2E Tests

**Files:**
- Create: `e2e/shopping-flow.spec.ts`

Playwright E2E test covering the full flow: search → add to list → optimize → see results.

```bash
git add -A
git commit -m "test: add E2E tests for core shopping flow"
```

---

## Task 21: CI/CD & Docker Production Setup

**Files:**
- Create: `Dockerfile`
- Create: `.github/workflows/ci.yml`
- Modify: `docker-compose.yml` (add production profile)

GitHub Actions: lint → test → build → deploy.

```bash
git add -A
git commit -m "ci: add GitHub Actions pipeline and production Dockerfile"
```
