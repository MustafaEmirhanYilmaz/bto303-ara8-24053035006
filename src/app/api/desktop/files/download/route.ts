import { downloadDesktopFile } from '@/lib/storage/blob-service';
import { apiErrorResponse, buildContentDisposition } from '@/lib/storage/http';
import { StorageApiError, desktopCodeSchema } from '@/lib/storage/validation';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = desktopCodeSchema.parse(searchParams.get('code') ?? '');
    const filePath = searchParams.get('path') ?? '';
    if (!filePath.trim()) {
      throw new StorageApiError('İndirilecek dosya yolu belirtilmelidir.', 400);
    }
    const inline = searchParams.get('inline') === '1';

    const file = await downloadDesktopFile(code, filePath);

    return new Response(file.stream, {
      status: 200,
      headers: {
        'Content-Type': file.contentType,
        'Content-Length': String(file.size),
        'Content-Disposition': buildContentDisposition(file.fileName, inline),
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
