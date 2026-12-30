import path from 'path';
import { PrismaClient } from '@prisma/client';

/**
 * Resolves the database connection string for Prisma Client runtime.
 *
 * - On Netlify production (NETLIFY=true): strictly requires a valid PostgreSQL
 *   connection string in DATABASE_URL. Fails closed if missing or SQLite.
 * - Locally: supports both PostgreSQL URLs and local SQLite `file:` URLs.
 */
function resolveDatabaseUrl() {
  const url = process.env.DATABASE_URL;

  if (!url || !url.trim()) {
    throw new Error(
      '[DATABASE CONFIGURATION ERROR] DATABASE_URL is missing.'
    );
  }

  const trimmed = url.trim().replace(/^["']|["']$/g, '');

  if (trimmed.startsWith('file:')) {
    if (process.env.NETLIFY === 'true') {
      throw new Error(
        '[DATABASE CONFIGURATION ERROR] SQLite file URL detected in DATABASE_URL on Netlify production.'
      );
    }
    const relPath = trimmed.slice('file:'.length);
    if (relPath.startsWith('./') || relPath.startsWith('.\\') || !path.isAbsolute(relPath)) {
      const cleanRel = relPath.replace(/^\.[\\/]/, '');
      const resolved = path.resolve(process.cwd(), 'prisma', cleanRel);
      return `file:${resolved}`;
    }
    return trimmed;
  }

  if (!trimmed.startsWith('postgresql://') && !trimmed.startsWith('postgres://')) {
    throw new Error(
      '[DATABASE CONFIGURATION ERROR] DATABASE_URL must start with postgresql://, postgres://, or file:.'
    );
  }

  return trimmed;
}

const globalForPrisma = globalThis;

function createPrismaClient() {
  const dbUrl = resolveDatabaseUrl();
  return new PrismaClient({
    datasources: {
      db: {
        url: dbUrl,
      },
    },
  });
}

// Single Prisma client instance reused across warm serverless invocations
export const db = globalForPrisma.prisma ?? createPrismaClient();
globalForPrisma.prisma = db;

export default db;
