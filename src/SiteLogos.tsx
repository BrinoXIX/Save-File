import { useState } from "react";
import { useLogo, publishLogo } from "./Brand";
import { Upload, RotateCcw } from "lucide-react";
async function prepare(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 10000000
  )
    throw Error("Choose a PNG, WebP or JPEG up to 10 MB.");
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    for (const width of [1000, 750, 500]) {
      const f = Math.min(
        1,
        width / img.naturalWidth,
        (width * 0.4) / img.naturalHeight,
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * f));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * f));
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      const out = canvas.toDataURL("image/webp", 0.94);
      if (out.length < 260000) return out;
    }
    throw Error("Try a simpler or smaller image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
function LogoEditor({ product }: { product: "savefile" | "screenfile" }) {
  const title = product === "savefile" ? "SaveFile" : "ScreenFile";
  const current = useLogo(product);
  const [draft, set] = useState<string>(),
    [busy, lock] = useState(false),
    [msg, say] = useState("");
  const preview = draft ?? current;
  async function choose(file: File) {
    lock(true);
    say("");
    try {
      set(await prepare(file));
      say("Preview ready. Save to publish across the site.");
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not open image.");
    } finally {
      lock(false);
    }
  }
  async function save() {
    if (draft === undefined) return;
    lock(true);
    try {
      await publishLogo(product, draft);
      set(undefined);
      say(draft ? "Logo published." : "Original logo restored.");
    } catch (e) {
      say((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <section className="logoDesk">
      <h2>{title}</h2>
      {["Dark", "Light"].map((theme, i) => (
        <div className="logoSample" key={theme}>
          <img
            src={preview || "/" + product + (i ? "-ink" : "") + ".svg?v=31"}
            alt={title + " logo"}
          />
          {theme}
        </div>
      ))}
      <div className="logoTools">
        <label>
          <Upload size={16} />
          Choose image
          <input
            aria-label={"Choose " + title + " logo"}
            disabled={busy}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void choose(file);
            }}
          />
        </label>
        <button
          disabled={busy || !current}
          onClick={() => {
            set("");
            say("Original logo selected. Save to restore.");
          }}
        >
          <RotateCcw size={16} />
          Restore original
        </button>
        {draft !== undefined && (
          <button
            disabled={busy}
            onClick={() => {
              set(undefined);
              say("");
            }}
          >
            Cancel
          </button>
        )}
        <button disabled={busy || draft === undefined} onClick={save}>
          Save logo
        </button>
      </div>
      <p role="status">{busy ? "Working…" : msg}</p>
    </section>
  );
}
export default function SiteLogos() {
  return (
    <>
      <p>
        Use a wide, transparent logo that works on both backgrounds. PNG, WebP
        or JPEG up to 10 MB. Changes apply to navigation, sign-in and footers
        for everyone.
      </p>
      <div className="logoDesks">
        <LogoEditor product="savefile" />
        <LogoEditor product="screenfile" />
      </div>
    </>
  );
}
