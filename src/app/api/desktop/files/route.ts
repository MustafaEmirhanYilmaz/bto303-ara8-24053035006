import { NextResponse } from 'next/server';
import { z } from 'zod';
import { deleteDesktopFile, getDirectoryListing } from '@/lib/storage/blob-service';
import { apiErrorResponse } from '@/lib/storage/http';
import { desktopCodeSchema } from '@/lib/storage/validation';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = desktopCodeSchema.parse(searchParams.get('code') ?? '');
    const path = searchParams.get('path') ?? '';
    const listing = await getDirectoryListing(code, path);
    return NextResponse.json({ ok: true, ...listing }, { status: 200 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const deleteFileSchema = z.object({
  code: desktopCodeSchema,
  path: z.string().min(1, 'Silinecek dosya yolu belirtilmelidir.'),
});

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const { code, path } = deleteFileSchema.parse(body);
    const quota = await deleteDesktopFile(code, path);
    return NextResponse.json({ ok: true, quota }, { status: 200 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
