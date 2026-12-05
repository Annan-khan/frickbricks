import { NextResponse } from 'next/server';
import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCacheStats } from '@/lib/cache';

export async function GET() {
  // Ensure Next.js treats health checks as live runtime requests rather than prerendering at build time.
  await connection();

  const startedAt = Date.now();
  let dbHealthy = false;
  let dbError: string | null = null;

  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('DB health check timeout')), 3000)
      ),
    ]);
    dbHealthy = true;
  } catch (err: any) {
    dbError = err?.message || 'Database unreachable';
  }

  const latencyMs = Date.now() - startedAt;
  const cache = getCacheStats();

  return NextResponse.json(
    {
      status: dbHealthy ? 'ok' : 'degraded',
      db: dbHealthy ? 'connected' : 'unreachable',
      ...(dbError ? { dbError } : {}),
      latencyMs,
      uptimeSeconds: Math.floor(process.uptime()),
      cache,
    },
    {
      status: dbHealthy ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}
