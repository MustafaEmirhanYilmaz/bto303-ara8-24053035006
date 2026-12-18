import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createDesktopFolder,
  deleteDesktopFolder,
  renameDesktopFolder,
} from '@/lib/storage/blob-service';
import { apiErrorResponse } from '@/lib/storage/http';
import { desktopCodeSchema } from '@/lib/storage/validation';

const createFolderSchema = z.object({
  code: desktopCodeSchema,
  parentPath: z.string().optional().default(''),
  name: z.string().min(1, 'Klasör adı gereklidir.'),
});

const renameFolderSchema = z.object({
  code: desktopCodeSchema,
  path: z.string().min(1, 'Yeniden adlandırılacak klasör yolu gereklidir.'),
  newName: z.string().min(1, 'Yeni klasör adı gereklidir.'),
});

const deleteFolderSchema = z.object({
  code: desktopCodeSchema,
  path: z.string().min(1, 'Silinecek klasör yolu gereklidir.'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { code, parentPath, name } = createFolderSchema.parse(body);
    const folder = await createDesktopFolder(code, parentPath, name);
    return NextResponse.json({ ok: true, folder }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { code, path, newName } = renameFolderSchema.parse(body);
    const folder = await renameDesktopFolder(code, path, newName);
    return NextResponse.json({ ok: true, folder }, { status: 200 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const { code, path } = deleteFolderSchema.parse(body);
    const quota = await deleteDesktopFolder(code, path);
    return NextResponse.json({ ok: true, quota }, { status: 200 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
