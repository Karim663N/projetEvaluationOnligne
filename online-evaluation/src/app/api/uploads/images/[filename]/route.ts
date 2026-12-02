import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const allowedFile = /^([0-9a-f-]{36})\.(jpg|png|webp|gif)$/i;
const contentTypes: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { filename } = await params;
    const match = allowedFile.exec(filename);
    if (!match) return NextResponse.json({ error: "Image not found" }, { status: 404 });
    const headers = { "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" };

    // Images stockees en base (table StoredFile).
    const stored = await prisma.storedFile.findUnique({ where: { id: match[1].toLowerCase() }, select: { data: true, mimeType: true } });
    if (stored) {
      return new NextResponse(new Uint8Array(stored.data), { status: 200, headers: { ...headers, "Content-Type": stored.mimeType, "Content-Length": String(stored.data.byteLength) } });
    }

    // Repli : anciennes images ecrites sur le disque (developpement local).
    const buffer = await readFile(path.join(process.cwd(), "public", "uploads", filename));
    const ext = path.extname(filename).slice(1).toLowerCase();
    return new NextResponse(new Uint8Array(buffer), { status: 200, headers: { ...headers, "Content-Type": contentTypes[ext], "Content-Length": String(buffer.byteLength) } });
  } catch {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }
}
