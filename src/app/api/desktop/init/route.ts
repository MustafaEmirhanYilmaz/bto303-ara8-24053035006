import { NextResponse } from 'next/server';
import { z } from 'zod';
import { initializeDesktop } from '@/lib/storage/blob-service';
import { apiErrorResponse } from '@/lib/storage/http';
import { desktopCodeSchema } from '@/lib/storage/validation';

const initBodySchema = z.object({
  code: desktopCodeSchema,
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { code } = initBodySchema.parse(body);
    const result = await initializeDesktop(code);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
