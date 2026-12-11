import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const form = await req.formData();
  const files = form.getAll('files').filter((item): item is File => item instanceof File);
  if (!files.length) return NextResponse.json({ error: 'Please select a photo first.' }, { status: 400 });
  if (files.length > 3) return NextResponse.json({ error: 'A maximum of 3 photos can be uploaded at once.' }, { status: 400 });
  for (const file of files) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return NextResponse.json({ error: 'Photos must be JPG, PNG, or WebP.' }, { status: 400 });
    if (file.size > 8 * 1024 * 1024) return NextResponse.json({ error: 'Each photo must be no larger than 8 MB.' }, { status: 400 });
  }
  const supabase = db();
  const bucket = 'event-photos';
  const { data: buckets } = await supabase.storage.listBuckets();
  if (!buckets?.some((item) => item.name === bucket)) {
    const { error } = await supabase.storage.createBucket(bucket, { public: true, fileSizeLimit: 8 * 1024 * 1024, allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] });
    if (error && !error.message.toLowerCase().includes('already')) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const urls: string[] = [];
  for (const file of files) {
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    urls.push(supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl);
  }
  return NextResponse.json({ urls });
}
