import dotenv from "dotenv";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";

dotenv.config({
  path: path.resolve(import.meta.dirname, "../../../.env"),
});

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set");
}

// pg waits forever by default, for a free connection and for an answer, so one
// stuck database would hold every request with it.
const adapter = new PrismaPg({
  connectionString: databaseUrl,
  max: Number(process.env.DATABASE_POOL_MAX) || 10,
  connectionTimeoutMillis: 5_000,
  query_timeout: 30_000,
});

export const db = new PrismaClient({ adapter });
