"use client";

import { useState } from "react";
import { shrinkImage } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";
import { BUCKET } from "@/lib/storage";

const MAX_TOTAL = 10;

/** Upload, remove and reorder restaurant photos. The first image is the cover. Value goes out as a JSON hidden field. */
export function ImageManager({ restaurantId, initial, name = "images" }: { restaurantId: string; initial: string[]; name?: string }) {
  const [images, setImages] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Photos are shrunk in the browser (the bucket takes files under 1 MB) and uploaded as soon as they're picked.
  async function upload(list: FileList | null) {
    setError(null);
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    if (images.length + files.length > MAX_TOTAL) return setError(`A restaurant can have up to ${MAX_TOTAL} photos. Remove some first.`);

    setUploading(true);
    const storage = createClient().storage.from(BUCKET);
    const urls: string[] = [];
    try {
      for (const file of files) {
        const blob = await shrinkImage(file);
        const path = `${restaurantId}/${crypto.randomUUID()}.jpg`;
        const { error: e } = await storage.upload(path, blob, { contentType: "image/jpeg" });
        if (e) throw new Error(`Upload failed for “${file.name}”: ${e.message}`);
        urls.push(storage.getPublicUrl(path).data.publicUrl);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      if (urls.length) setImages((prev) => [...prev, ...urls]);
      setUploading(false);
    }
  }

  const makeCover = (src: string) => setImages((prev) => [src, ...prev.filter((x) => x !== src)]);
  const remove = (src: string) => setImages((prev) => prev.filter((x) => x !== src));

  return (
    <div className="field wide">
      Photos <small>(the first photo is the cover · changes are kept when you save)</small>
      <input type="hidden" name={name} value={JSON.stringify(images)} />
      <div className="photo-grid">
        {images.map((src, i) => (
          <figure className="photo-tile" key={src}>
            <img src={src} alt={i === 0 ? "Cover photo" : `Restaurant photo ${i + 1}`} />
            {i === 0 && <span className="photo-cover">Cover</span>}
            <figcaption>
              {i > 0 && (
                <button type="button" onClick={() => makeCover(src)}>
                  Make cover
                </button>
              )}
              <button type="button" aria-label="Remove photo" onClick={() => remove(src)}>
                Remove
              </button>
            </figcaption>
          </figure>
        ))}
        {images.length < MAX_TOTAL && (
          <label className="photo-add">
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploading}
              onChange={(e) => {
                upload(e.target.files);
                e.target.value = "";
              }}
            />
            <span>{uploading ? "Uploading…" : "+ Add photos"}</span>
            <small>JPG, PNG or WebP</small>
          </label>
        )}
      </div>
      {!images.length && <p className="muted">No photos yet. Diners see a stock photo until you add one.</p>}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
