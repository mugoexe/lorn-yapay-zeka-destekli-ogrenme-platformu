import { NextResponse, type NextRequest } from "next/server";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import { executeGlobalSearch } from "@/server/search/global-search";

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q") ?? "";
    if (!q.trim()) {
      return NextResponse.json({ hits: [] }, { status: 200 });
    }
    const actor = await getOptionalActor();
    const hits = await executeGlobalSearch({ q }, actor);
    return NextResponse.json({ hits }, { status: 200 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message, hits: [] }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Arama yapılamadı.", hits: [] }, { status: 500 });
  }
}

