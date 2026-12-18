import { NextResponse } from 'next/server';
import { uploadFilesToFolder } from '@/lib/storage/blob-service';
import { MAX_FILE_BYTES } from '@/lib/storage/constants';
import { apiErrorResponse } from '@/lib/storage/http';
import { StorageApiError, desktopCodeSchema } from '@/lib/storage/validation';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const rawCode = formData.get('code');
    if (typeof rawCode !== 'string') {
      throw new StorageApiError('Masaüstü kodu gereklidir.', 400);
    }
    const code = desktopCodeSchema.parse(rawCode);

    const rawFolderPath = formData.get('folderPath');
    const folderPath = typeof rawFolderPath === 'string' ? rawFolderPath : '';

    const fileEntries = formData.getAll('files');
    if (fileEntries.length === 0) {
      throw new StorageApiError('Yüklenecek dosya bulunamadı.', 400);
    }

    const prepared: Array<{ name: string; contentType: string; buffer: Buffer }> = [];

    for (const item of fileEntries) {
      if (!(item instanceof File)) {
        throw new StorageApiError('Geçersiz dosya yükleme alanı.', 400);
      }
      if (item.size > MAX_FILE_BYTES) {
        throw new StorageApiError(
          `"${item.name}" dosyası 3 MB sınırını aşıyor.`,
          413
        );
      }
      const arrayBuf = await item.arrayBuffer();
      prepared.push({
        name: item.name,
        contentType: item.type || 'application/octet-stream',
        buffer: Buffer.from(arrayBuf),
      });
    }

    const result = await uploadFilesToFolder(code, folderPath, prepared);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
