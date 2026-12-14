import { NextResponse, type NextRequest } from "next/server";
import { AppError } from "@/server/auth/guards";
import { uploadFileSourceToNotebook } from "@/features/notebook-studio/service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id: notebookId } = await context.params;
    const formData = await request.formData();
    const fileEntry = formData.get("file");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Lütfen yüklenecek geçerli bir PDF veya metin dosyası seçin." },
        { status: 400 },
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const source = await uploadFileSourceToNotebook({
      notebookId,
      originalFilename: fileEntry.name,
      mimeType: fileEntry.type || "application/octet-stream",
      buffer,
    });

    return NextResponse.json({ ok: true, source }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { ok: false, error: "Belge yükleme sırasında bir hata oluştu." },
      { status: 500 },
    );
  }
}

