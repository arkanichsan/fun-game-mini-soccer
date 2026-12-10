import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const maxDuration = 60;

const BUCKET = 'event-photos';
const MAX_FILE_SIZE = 7 * 1024 * 1024;

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });

  const apiKey = process.env.LEONARDO_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'Background removal belum aktif. Tambahkan LEONARDO_API_KEY di Environment Variables Vercel.' }, { status: 503 });

  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'Pilih foto pemenang terlebih dahulu.' }, { status: 400 });
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return NextResponse.json({ error: 'Format foto harus JPG, PNG, atau WebP.' }, { status: 400 });
  if (file.size > MAX_FILE_SIZE) return NextResponse.json({ error: 'Ukuran foto maksimal 7 MB untuk proses AI.' }, { status: 400 });

  const supabase = db();
  const { data: buckets } = await supabase.storage.listBuckets();
  if (!buckets?.some((item) => item.name === BUCKET)) {
    const { error } = await supabase.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 8 * 1024 * 1024, allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] });
    if (error && !error.message.toLowerCase().includes('already')) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const id = crypto.randomUUID();
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const originalPath = `awards/original-${id}.${ext}`;
  const cutoutPath = `awards/cutout-${id}.png`;
  const originalBytes = Buffer.from(await file.arrayBuffer());

  const { error: originalUploadError } = await supabase.storage.from(BUCKET).upload(originalPath, originalBytes, { contentType: file.type, upsert: false });
  if (originalUploadError) return NextResponse.json({ error: originalUploadError.message }, { status: 500 });

  try {
    const response = await fetch('https://cloud.leonardo.ai/api/rest/v2/generationssync', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        model: 'remove-bg',
        ephemeral: true,
        parameters: {
          size: 'full',
          format: 'png',
          guidances: { image_reference: [{ image: { type: 'BASE64', data: originalBytes.toString('base64') } }] },
        },
      }),
      signal: AbortSignal.timeout(50000),
    });

    const result = await response.json().catch(() => ({}));
    const apiError = result?.errors?.[0]?.message || result?.errors?.[0]?.title;
    if (!response.ok || apiError) {
      const detail = apiError || result?.message || `Layanan AI mengembalikan status ${response.status}.`;
      throw new Error(detail);
    }

    const outputUrl = result?.generateSync?.results?.[0]?.url;
    if (!outputUrl || typeof outputUrl !== 'string' || !outputUrl.startsWith('https://')) throw new Error('AI tidak mengembalikan hasil PNG transparan yang valid.');

    const imageResponse = await fetch(outputUrl, { signal: AbortSignal.timeout(20000) });
    if (!imageResponse.ok) throw new Error('Gagal mengunduh hasil background removal dari layanan AI.');
    const pngBytes = Buffer.from(await imageResponse.arrayBuffer());
    if (!pngBytes.length || pngBytes.length > 8 * 1024 * 1024) throw new Error('Ukuran hasil PNG tidak valid atau melebihi 8 MB.');

    const { error: cutoutUploadError } = await supabase.storage.from(BUCKET).upload(cutoutPath, pngBytes, { contentType: 'image/png', upsert: false });
    if (cutoutUploadError) throw new Error(cutoutUploadError.message);

    const originalUrl = supabase.storage.from(BUCKET).getPublicUrl(originalPath).data.publicUrl;
    const transparentUrl = supabase.storage.from(BUCKET).getPublicUrl(cutoutPath).data.publicUrl;
    return NextResponse.json({
      url: transparentUrl,
      originalUrl,
      cost: result?.generateSync?.cost || null,
      contentType: 'image/png',
    });
  } catch (error) {
    await supabase.storage.from(BUCKET).remove([originalPath]);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal menghapus background foto.' }, { status: 502 });
  }
}
