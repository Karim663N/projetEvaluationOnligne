import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { uploadToSupabase, deleteFromSupabase, isSupabaseConfigured } from '@/lib/supabase-uploads';

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Non autorisé' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ success: false, error: 'Aucun fichier fourni' }, { status: 400 });
    }

    // Validate size (< 5MB) and type
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: 'Fichier trop volumineux (max 5 Mo)' }, { status: 400 });
    }

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      return NextResponse.json({ success: false, error: 'Format non supporté (JPEG, PNG, WEBP uniquement)' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const ext = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1] || 'png';
    const previous = await prisma.user.findUnique({ where: { id: user.id }, select: { avatarUrl: true } });

    let avatarUrl: string;
    if (isSupabaseConfigured()) {
      // Supabase Storage (si configure)
      avatarUrl = await uploadToSupabase('profile', `user-${user.id}-${Date.now()}.${ext}`, arrayBuffer, file.type);
    } else {
      // Sinon, stockage en base (table StoredFile) : le disque de Vercel n'est pas persistant.
      const buffer = Buffer.from(arrayBuffer);
      const stored = await prisma.storedFile.create({
        data: { kind: 'AVATAR', mimeType: file.type, data: buffer, size: buffer.byteLength, ownerId: user.id },
        select: { id: true },
      });
      avatarUrl = `/api/uploads/images/${stored.id}.${ext}`;
    }

    // Supprime l'ancien avatar, ou qu'il soit stocke.
    const oldUrl = previous?.avatarUrl;
    if (oldUrl && oldUrl !== avatarUrl) {
      const storedId = oldUrl.match(/^\/api\/uploads\/images\/([0-9a-f-]{36})\./i)?.[1];
      if (storedId) await prisma.storedFile.deleteMany({ where: { id: storedId, kind: 'AVATAR', ownerId: user.id } });
      else if (oldUrl.includes('supabase') && isSupabaseConfigured()) await deleteFromSupabase(oldUrl);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl },
    });

    return NextResponse.json({ success: true, avatarUrl });
  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error('Avatar upload error:', errorObj);
    return NextResponse.json({ success: false, error: errorObj.message || 'Erreur lors du téléchargement' }, { status: 500 });
  }
}
