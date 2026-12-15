import { NextResponse } from "next/server";
import { AppError } from "@/server/auth/guards";
import { exportUserKvkkData } from "@/features/account/service";

export async function GET() {
  try {
    const payload = await exportUserKvkkData();
    const dateTag = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="lorn-kvkk-veri-aktarimi-${dateTag}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Veri dışa aktarma sırasında beklenmeyen bir hata oluştu." },
      { status: 500 },
    );
  }
}

