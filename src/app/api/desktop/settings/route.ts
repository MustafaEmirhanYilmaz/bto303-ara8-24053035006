import { NextResponse } from 'next/server';
import { getDesktopSettings, saveDesktopSettings } from '@/lib/storage/blob-service';
import { apiErrorResponse } from '@/lib/storage/http';
import { desktopCodeSchema, settingsPayloadSchema } from '@/lib/storage/validation';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = desktopCodeSchema.parse(searchParams.get('code') ?? '');
    const settings = await getDesktopSettings(code);
    return NextResponse.json({ ok: true, settings }, { status: 200 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { code, theme, wallpaper } = settingsPayloadSchema.parse(body);
    const settings = await saveDesktopSettings(code, { theme, wallpaper });
    return NextResponse.json({ ok: true, settings }, { status: 200 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
