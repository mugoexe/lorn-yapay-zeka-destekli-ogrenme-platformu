import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getEnv } from "@/server/env";

export async function GET() {
  const startedAt = Date.now();
  try {
    const env = getEnv();
    await db.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - startedAt;

    return NextResponse.json(
      {
        status: "ok",
        service: "lorn-learning-platform",
        environment: env.NODE_ENV,
        aiProvider: env.AI_PROVIDER,
        database: "connected",
        latencyMs,
        timestamp: new Date().toISOString(),
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      {
        status: "error",
        service: "lorn-learning-platform",
        database: "disconnected",
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}

