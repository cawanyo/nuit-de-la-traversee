"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

const MAX_SIDE = 2000;
const SHRINK_ABOVE = 1.5 * 1024 * 1024;

/** Re-encodes a large photo as a JPEG of at most 2000 px a side, so uploads stay small and fast. */
async function shrink(file: File): Promise<File> {
  if (file.size <= SHRINK_ABOVE) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file; // the server still checks size and format
  }
}

/**
 * Photo picker for organizer forms: shows the current photo, previews a newly chosen file,
 * and can remove the photo. Submits `photo` (file) and `removePhoto` ("1") with its form.
 */
export function PhotoField({
  current,
  fallback,
  label = "Photo",
  fallbackNote,
}: {
  current?: string;
  /** Shown when there is no photo of its own (e.g. a vendor's category photo). */
  fallback?: string;
  label?: string;
  fallbackNote?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);

  // React resets the form after a successful save; clear the preview with it.
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const onReset = () => {
      setPreview((p) => {
        if (p) URL.revokeObjectURL(p);
        return null;
      });
      setRemoved(false);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  const own = preview ?? (removed ? null : current || null);
  const shown = own ?? fallback ?? null;

  async function choose(e: React.ChangeEvent<HTMLInputElement>) {
    const el = e.currentTarget;
    const picked = el.files?.[0];
    if (preview) URL.revokeObjectURL(preview);
    if (!picked) return setPreview(null);
    setBusy(true);
    const file = await shrink(picked);
    if (file !== picked) {
      const dt = new DataTransfer();
      dt.items.add(file);
      el.files = dt.files;
    }
    setBusy(false);
    setPreview(URL.createObjectURL(file));
    setRemoved(false);
  }

  function remove() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    if (input.current) input.current.value = "";
    setRemoved(true);
  }

  return (
    <div className="grid content-start gap-3">
      <span className="caps text-[0.68rem] text-sand">{label}</span>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[2px] border border-line bg-ink-2">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- previews a local file before upload
          <img src={shown} alt="" className={`h-full w-full object-cover ${own ? "" : "opacity-45"}`} />
        ) : (
          <div className="grid h-full place-items-center text-muted">
            <Icon name="image" size={28} />
          </div>
        )}
        {!own && fallback && fallbackNote && (
          <span className="absolute inset-x-0 bottom-0 bg-ink/80 px-3 py-2 text-xs text-sand">{fallbackNote}</span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <label htmlFor={id} className="btn btn-ghost !min-h-10 cursor-pointer !px-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-champagne">
          <Icon name="image" size={16} /> {own ? "Remplacer" : "Ajouter une photo"}
          <input
            ref={input}
            id={id}
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={choose}
            className="sr-only"
          />
        </label>
        {own && (
          <button type="button" onClick={remove} className="btn btn-ghost !min-h-10 !px-4 !text-danger">
            <Icon name="trash" size={16} /> Retirer
          </button>
        )}
      </div>
      {removed && <input type="hidden" name="removePhoto" value="1" />}
      <p className="text-xs text-muted" aria-live="polite">
        {busy ? "Préparation de la photo…" : "JPEG, PNG ou WebP. Les grandes photos sont réduites automatiquement."}
      </p>
    </div>
  );
}
