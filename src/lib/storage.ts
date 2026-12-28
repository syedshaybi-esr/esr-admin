export const BUCKET = "restaurant-images";
export const MAX_IMAGE_BYTES = 1_048_576;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const publicPrefix = () => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`;

/** The storage path of a public URL in our bucket, or null for outside / stock images. */
export function ownPath(url: string, restaurantId: string) {
  const prefix = publicPrefix();
  if (!url.startsWith(prefix)) return null;
  const path = decodeURIComponent(url.slice(prefix.length));
  return path.startsWith(`${restaurantId}/`) ? path : null;
}
