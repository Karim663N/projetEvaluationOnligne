import { supabase, supabaseAdmin, SUPABASE_BUCKET } from './supabase';

/**
 * Uploads a file (Buffer or File) to Supabase Storage and returns the public URL.
 * @param folder Subfolder name (e.g. 'profile', 'cvs', 'exams')
 * @param filename Unique file name
 * @param fileBuffer Buffer or File data
 * @param contentType Mime type (e.g. 'image/png', 'application/pdf')
 */
export async function uploadToSupabase(
  folder: string,
  filename: string,
  fileBuffer: Buffer | ArrayBuffer,
  contentType: string
): Promise<string> {
  const filePath = `${folder}/${filename}`;

  const { error } = await supabaseAdmin.storage
    .from(SUPABASE_BUCKET)
    .upload(filePath, fileBuffer, {
      contentType,
      upsert: true,
    });

  if (error) {
    throw new Error(`Supabase upload error: ${error.message}`);
  }

  const { data } = supabase.storage
    .from(SUPABASE_BUCKET)
    .getPublicUrl(filePath);

  return data.publicUrl;
}

/**
 * Deletes a file from Supabase Storage by its public URL or file path.
 */
export async function deleteFromSupabase(fileUrlOrPath: string): Promise<void> {
  try {
    let filePath = fileUrlOrPath;
    if (fileUrlOrPath.includes(`/storage/v1/object/public/${SUPABASE_BUCKET}/`)) {
      filePath = fileUrlOrPath.split(`/storage/v1/object/public/${SUPABASE_BUCKET}/`)[1];
    }

    if (filePath) {
      await supabaseAdmin.storage.from(SUPABASE_BUCKET).remove([filePath]);
    }
  } catch (err) {
    console.error('Error deleting file from Supabase:', err);
  }
}
