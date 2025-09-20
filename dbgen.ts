import {$} from 'bun'

import { migrate } from "drizzle-orm/bun-sqlite/migrator";

import { drizzle } from "drizzle-orm/bun-sqlite";
import { Database } from "bun:sqlite";

console.log(`Seeding complete.`);
await $`rm -rf sqlite.db`
await $`bun x drizzle-kit generate`
const sqlite = new Database("sqlite.db");
const db = drizzle(sqlite);
migrate(db, { migrationsFolder: "./drizzle" });
console.log(`Migration complete.`);