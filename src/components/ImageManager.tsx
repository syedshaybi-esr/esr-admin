"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BUCKET, IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/storage";

const MAX_TOTAL = 10;
const MAX_BATCH = 5;

/** Upload, remove and reorder restaurant photos. The first image is the cover. Value goes out as a JSON hidden field. */
export function ImageManager({ restaurantId, initial, name = "images" }: { restaurantId: string; initial: string[]; name?: string }) {
  const [images, setImages] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function upload(list: FileList | null) {
    setError(null);
    const files = Array.from(list ?? []);
    if (!files.length) return;
    if (files.length > MAX_BATCH) return setError(`Upload up to ${MAX_BATCH} images at a time.`);
    if (images.length + files.length > MAX_TOTAL) return setError(`A restaurant can have up to ${MAX_TOTAL} images. Remove some first.`);
    const bad = files.find((f) => f.size > MAX_IMAGE_BYTES || !IMAGE_TYPES.includes(f.type));
    if (bad) return setError(`“${bad.name}” isn’t allowed. Use JPG, PNG or WebP images under 1 MB.`);

    setUploading(true);
    const storage = createClient().storage.from(BUCKET);
    const urls: string[] = [];
    for (const file of files) {
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${restaurantId}/${crypto.randomUUID()}.${ext}`;
      const { error: e } = await storage.upload(path, file, { contentType: file.type });
      if (e) {
        setError(`Upload failed for “${file.name}”: ${e.message}`);
        break;
      }
      urls.push(storage.getPublicUrl(path).data.publicUrl);
    }
    setImages((prev) => [...prev, ...urls]);
    setUploading(false);
  }

  const move = (i: number, by: number) =>
    setImages((prev) => {
      const next = [...prev];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });

  return (
    <div className="field wide">
      Photos (first one is the cover)
      <input type="hidden" name={name} value={JSON.stringify(images)} />
      {images.length ? (
        <div className="thumbs">
          {images.map((src, i) => (
            <div className="thumb" key={src}>
              <img src={src} alt={`Restaurant photo ${i + 1}`} />
              {i === 0 && <span className="cover">Cover</span>}
              <div className="tools">
                <button type="button" aria-label="Move left" disabled={i === 0} onClick={() => move(i, -1)}>
                  ←
                </button>
                <button type="button" aria-label="Move right" disabled={i === images.length - 1} onClick={() => move(i, 1)}>
                  →
                </button>
                <button type="button" aria-label="Remove photo" onClick={() => setImages((p) => p.filter((x) => x !== src))}>
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">No photos yet. Diners see a stock photo until you add one.</p>
      )}
      <input
        type="file"
        accept={IMAGE_TYPES.join(",")}
        multiple
        disabled={uploading}
        onChange={(e) => {
          upload(e.target.files);
          e.target.value = "";
        }}
      />
      <span className="muted">{uploading ? "Uploading…" : `Up to ${MAX_BATCH} at a time, JPG/PNG/WebP, 1 MB each. Changes are kept when you save.`}</span>
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
