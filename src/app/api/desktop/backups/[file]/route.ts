import { NextResponse } from "next/server";
import { AppError } from "@/server/auth/guards";
import { readBackupFileForDownload } from "@/features/desktop/service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ file: string }> },
) {
  try {
    const { file } = await context.params;
    const { buffer, fileName } = await readBackupFileForDownload(file);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Yedek dosyası indirilemedi." },
      { status: 500 },
    );
  }
}
