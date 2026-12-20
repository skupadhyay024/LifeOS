import { useEffect, useState } from "react";
import { doc, writeBatch, type Firestore } from "firebase/firestore";
import { templateURL, readTemplate } from "./template";
import { X } from "lucide-react";
import { days, compress } from "./exercises";

function draft(file: File, fallback: string) {
  const words = file.name
    .replace(/\.[^.]+$/, "")
    .split(/[\s_.-]+/)
    .filter(Boolean);
  const day = days.find((d) =>
    words.some((w) => w.toLowerCase() === d.toLowerCase()),
  );
  const name = words
    .filter((w) => w.toLowerCase() !== day?.toLowerCase())
    .join(" ");
  return {
    filename: file.name,
    day: day ?? fallback,
    name,
    id: crypto.randomUUID(),
  };
}
type Draft = ReturnType<typeof draft> & { override?: string };

function Preview({ file }: { file: File }) {
  const [src, set] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(file);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img src={src} alt={file.name} />;
}

export default function BulkExercises({
  db,
  close,
}: {
  db: Firestore;
  close: () => void;
}) {
  const [items, set] = useState<Draft[]>([]);
  const [day, choose] = useState(days[0]);
  const [progress, report] = useState("");
  const [error, fail] = useState("");
  const [images, setImages] = useState(new Map<string, File>());
  const [csvName, setCsvName] = useState("");
  const keyFor = (row: Draft) => (row.override ?? row.filename).toLowerCase();
  const used = new Set(items.map(keyFor));
  const missing = items.filter((row) => !images.has(keyFor(row))).length;
  const unused = [...images].filter(([key]) => !used.has(key));
  async function addFiles(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (!files.length) return;
    const csv = files.filter((f) => /\.csv$/i.test(f.name));
    const added = files.filter((f) => !csv.includes(f));
    fail("");
    report("Reading files…");
    try {
      if (csv.length > 1) throw Error("Select one CSV at a time.");
      const next = new Map(images);
      const fresh: File[] = [];
      for (const file of added) {
        const key = file.name.toLowerCase();
        if (file.type === "image/gif" && file.size > 750000)
          throw Error(file.name + " exceeds the 750 KB GIF limit.");
        if (!next.has(key)) fresh.push(file);
        else if (
          !confirm("Replace " + file.name + " for every matching exercise?")
        )
          continue;
        next.set(key, file);
      }
      if (csv.length) {
        const rows = readTemplate(await csv[0].text());
        if (
          items.length &&
          !confirm(
            "Use the CSV for exercise names and days? This replaces the current draft rows and keeps your selected images.",
          )
        )
          return;
        set(rows);
        setCsvName(csv[0].name);
      } else if (!csvName) {
        set((current) => [
          ...current,
          ...fresh.map((file) => draft(file, day)),
        ]);
      }
      setImages(next);
    } catch (e) {
      fail(
        e instanceof Error ? e.message : "Could not read the selected files.",
      );
    } finally {
      report("");
    }
  }
  function change(item: Draft, fields: Partial<Draft>) {
    set(items.map((row) => (row === item ? { ...row, ...fields } : row)));
  }
  async function upload() {
    if (progress || missing || !items.length) return;
    fail("");
    const records = [];
    for (const item of items) {
      const file = images.get(keyFor(item))!;
      report("Preparing " + (records.length + 1) + " of " + items.length + "…");
      if (!item.name.trim() || item.name.length > 100) {
        fail(file.name + " needs an exercise name of 1–100 characters.");
        report("");
        return;
      }
      try {
        const image = await compress(file);
        records.push({
          id: item.id,
          data: { k: 1, name: item.name.trim(), day: item.day, image },
        });
      } catch {
        fail(
          file.name +
            " could not be prepared. Remove it and choose a readable photo or a GIF up to 750 KB.",
        );
        report("");
        return;
      }
    }
    // Keep each request below Firestore's size limit even with embedded GIFs.
    for (let i = 0; i < records.length; i += 8) {
      const group = records.slice(i, i + 8);
      report("Saving " + (i + group.length) + " of " + records.length + "…");
      try {
        if (!navigator.onLine) throw Error();
        const batch = writeBatch(db);
        for (const { id, data } of group)
          batch.set(doc(db, "records", id), data);
        await batch.commit();
        set((remaining) => remaining.slice(group.length));
      } catch {
        fail(
          i +
            " saved. Check your connection and retry the remaining exercises.",
        );
        report("");
        return;
      }
    }
    close();
  }
  return (
    <div className="shade">
      <form
        className="bulk"
        role="dialog"
        aria-label="Bulk upload"
        onSubmit={(e) => {
          e.preventDefault();
          upload();
        }}
      >
        <h2>
          Bulk upload
          <button
            type="button"
            aria-label="Close"
            disabled={!!progress}
            onClick={close}
          >
            <X />
          </button>
        </h2>
        <p>
          Add one or more GIFs or photos. You can add a CSV before or after the
          images. GIFs must be 750 KB or smaller.
        </p>
        <a className="link" download="LifeOS-workouts.csv" href={templateURL}>
          Download bulk upload template (CSV)
        </a>
        <fieldset disabled={!!progress}>
          <label>
            Upload workout CSV (optional)
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => addFiles(e.target)}
            />
          </label>
          {!csvName && (
            <label>
              Day for new files without a weekday
              <select value={day} onChange={(e) => choose(e.target.value)}>
                {days.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Add GIFs or photos
            <input
              type="file"
              multiple
              accept="image/*,.csv,text/csv"
              onChange={(e) => addFiles(e.target)}
            />
          </label>
          {csvName && (
            <div className="mapping-summary" role="status">
              <b>{csvName}</b>
              <p>
                {items.length - missing} of {items.length} exercises matched ·{" "}
                {missing} missing
              </p>
              {unused.length > 0 && (
                <small>
                  Unused images (will not be saved) —{" "}
                  {unused.map(([, f]) => f.name).join(", ")}
                </small>
              )}
            </div>
          )}
          {items.map((item, i) => {
            const file = images.get(keyFor(item));
            return (
              <div className="exercise-draft" key={item.id}>
                {file ? (
                  <Preview file={file} />
                ) : (
                  <strong className="missing-image">Missing</strong>
                )}
                <div>
                  <input
                    required
                    aria-label={"Exercise name " + (i + 1)}
                    placeholder="Exercise name"
                    maxLength={100}
                    value={item.name}
                    onChange={(e) => change(item, { name: e.target.value })}
                  />
                  <select
                    aria-label={"Workout day " + (i + 1)}
                    value={item.day}
                    onChange={(e) => change(item, { day: e.target.value })}
                  >
                    {days.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                  <small className="file-match">
                    {csvName ? "CSV expects " : "Image · "}
                    {item.filename}
                  </small>
                  {csvName && (
                    <select
                      aria-label={"Image for " + item.name}
                      value={file ? keyFor(item) : ""}
                      onChange={(e) =>
                        change(item, { override: e.target.value })
                      }
                    >
                      {!file && (
                        <option value="" disabled>
                          Choose an image
                        </option>
                      )}
                      {[...images].map(([key, f]) => (
                        <option key={key} value={key}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={"Remove " + item.name}
                  onClick={() => {
                    set(items.filter((row) => row !== item));
                    if (!csvName) {
                      const next = new Map(images);
                      next.delete(keyFor(item));
                      setImages(next);
                    }
                    fail("");
                  }}
                >
                  <X size={20} />
                </button>
              </div>
            );
          })}
        </fieldset>
        <footer>
          {missing > 0 && (
            <small>Add or select the missing images to save.</small>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className="primary"
            disabled={!items.length || !!progress || missing > 0}
          >
            {progress ||
              (items.length
                ? "Save " +
                  items.length +
                  (items.length === 1 ? " exercise" : " exercises")
                : "Save exercises")}
          </button>
        </footer>
      </form>
    </div>
  );
}
