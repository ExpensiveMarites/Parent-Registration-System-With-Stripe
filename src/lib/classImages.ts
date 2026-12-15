import { supabase } from '@/lib/supabase'

/** Public Supabase Storage bucket for class photos (see migrations). */
export const CLASS_IMAGE_BUCKET = 'class-images'
const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp']

/**
 * Upload a class photo and return its public URL.
 * Only admins can write to the bucket (enforced by storage policies).
 */
export async function uploadClassImage(file: File): Promise<string> {
  if (!ALLOWED.includes(file.type)) {
    throw new Error('Please choose a JPG, PNG or WebP image.')
  }
  if (file.size > MAX_BYTES) {
    throw new Error('Image must be 5 MB or smaller.')
  }

  const ext =
    file.type === 'image/png'
      ? 'png'
      : file.type === 'image/webp'
        ? 'webp'
        : 'jpg'
  const path = `${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage
    .from(CLASS_IMAGE_BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: '31536000' })
  if (error) throw error

  return supabase.storage.from(CLASS_IMAGE_BUCKET).getPublicUrl(path).data
    .publicUrl
}
