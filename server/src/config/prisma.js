const { PrismaClient } = require('@prisma/client');

function buildPooledDatabaseUrl(rawUrl) {
  if (!rawUrl || !/^postgres(ql)?:\/\//i.test(rawUrl)) {
    return undefined;
  }
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', '15');
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '20');
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

const pooledUrl = buildPooledDatabaseUrl(process.env.DATABASE_URL);

const prisma = new PrismaClient({
  ...(pooledUrl ? { datasources: { db: { url: pooledUrl } } } : {}),
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

module.exports = prisma;
