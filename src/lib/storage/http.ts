import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { StorageApiError } from './validation';

export function apiErrorResponse(err: unknown): NextResponse {
  if (err instanceof StorageApiError) {
    return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0]?.message || 'Geçersiz istek verisi.';
    return NextResponse.json({ ok: false, error: firstIssue }, { status: 400 });
  }
  if (err instanceof SyntaxError) {
    return NextResponse.json(
      { ok: false, error: 'Geçersiz JSON gövdesi gönderildi.' },
      { status: 400 }
    );
  }
  const message =
    err instanceof Error && err.message
      ? err.message
      : 'Sunucu tarafında beklenmeyen bir hata oluştu.';
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}

export function buildContentDisposition(fileName: string, inline: boolean): string {
  const dispositionType = inline ? 'inline' : 'attachment';
  const asciiFallback = fileName
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(fileName);
  return `${dispositionType}; filename="${asciiFallback || 'dosya'}"; filename*=UTF-8''${encoded}`;
}
