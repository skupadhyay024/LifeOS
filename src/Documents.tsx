import { useState, useEffect, useRef } from "react";
import {
  Bytes,
  doc,
  getDocFromServer,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { FileText, X, Trash2 } from "lucide-react";
import worker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

type Entry = { id: string; name: string; size: number };
const chunk = 750000;
const parts = (size: number) =>
  Array.from({ length: Math.ceil(size / chunk) }, (_, i) => String(i));
async function loadPdf(data: Uint8Array) {
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdf.GlobalWorkerOptions.workerSrc = worker;
  const task = pdf.getDocument({ data });
  try {
    return await task.promise;
  } catch (e) {
    await task.destroy();
    throw e;
  }
}
function Reader({
  entry,
  db,
  close,
}: {
  entry: Entry;
  db: Firestore;
  close: () => void;
}) {
  const [pdf, set] = useState<PDFDocumentProxy>();
  const [page, turn] = useState(1);
  const [zoom, scale] = useState(1);
  const [error, fail] = useState("");
  const [url, link] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true,
      src = "",
      loaded: PDFDocumentProxy | undefined;
    async function read() {
      const data = new Uint8Array(entry.size);
      await Promise.all(
        parts(entry.size).map(async (id, i) => {
          const snap = await getDocFromServer(
            doc(db, "records", entry.id, "pages", id),
          );
          const bytes: Bytes = snap.data()?.content;
          data.set(bytes.toUint8Array(), i * chunk);
        }),
      );
      if (!active) return;
      src = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
      link(src);
      loaded = await loadPdf(data);
      if (active) set(loaded);
      else await loaded.loadingTask.destroy();
    }
    read().catch(() => {
      if (active)
        fail(
          "Could not open this PDF. Check your connection or download the original.",
        );
    });
    return () => {
      active = false;
      URL.revokeObjectURL(src);
      loaded?.loadingTask.destroy();
    };
  }, [db, entry]);
  useEffect(() => {
    if (!pdf) return;
    let active = true,
      task: RenderTask | undefined;
    pdf
      .getPage(page)
      .then(async (p) => {
        if (!active) return;
        const el = canvas.current!,
          container = pane.current!;
        container.scrollTo(0, 0);
        const base = p.getViewport({ scale: 1 });
        const width = container.clientWidth * zoom;
        const viewport = p.getViewport({
          scale: Math.min(
            (width * 2) / base.width,
            Math.sqrt(8000000 / (base.width * base.height)),
          ),
        });
        el.width = viewport.width;
        el.height = viewport.height;
        el.style.width = zoom * 100 + "%";
        task = p.render({ canvas: el, viewport });
        await task.promise;
      })
      .catch(() => {
        if (active)
          fail("Unable to render this page. Download the PDF to view it.");
      });
    return () => {
      active = false;
      task?.cancel();
    };
  }, [pdf, page, zoom]);
  return (
    <div className="shade">
      <section className="reader" role="dialog" aria-label={entry.name}>
        <h2>
          {entry.name}
          <button aria-label="Close PDF" onClick={close}>
            <X />
          </button>
        </h2>
        {url && (
          <a
            className="link"
            href={url}
            download={entry.name.replace(/\.pdf$/i, "") + ".pdf"}
          >
            Download PDF
          </a>
        )}
        <div ref={pane} className="paper">
          {error ? (
            <p role="alert">{error}</p>
          ) : pdf ? (
            <canvas ref={canvas} aria-label={"Page " + page} />
          ) : (
            <p>Opening PDF…</p>
          )}
        </div>
        {pdf && (
          <footer>
            <button disabled={page === 1} onClick={() => turn(page - 1)}>
              Previous
            </button>
            <span>
              {page} / {pdf.numPages}
            </span>
            <button
              disabled={page === pdf.numPages}
              onClick={() => turn(page + 1)}
            >
              Next
            </button>
            <button onClick={() => scale(zoom === 1 ? 2 : 1)}>
              {zoom === 1 ? "Zoom in" : "Fit width"}
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}
export default function Documents({
  db,
  entries,
  adding,
  close,
}: {
  db: Firestore;
  entries: Entry[];
  adding: boolean;
  close: () => void;
}) {
  const [opened, show] = useState<Entry>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [name, title] = useState("");
  async function upload(file: File) {
    if (!name.trim() || !file.size || file.size > 6000000)
      return fail("Enter a name and select a PDF up to 6 MB.");
    wait(true);
    fail("");
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      if (!new TextDecoder().decode(data.slice(0, 1024)).includes("%PDF-"))
        throw Error();
      const pdf = await loadPdf(data.slice());
      await pdf.loadingTask.destroy();
      if (!navigator.onLine) throw Error();
      const ref = doc(db, "records", crypto.randomUUID());
      const batch = writeBatch(db);
      batch.set(ref, { k: 8, name: name.trim(), size: file.size });
      parts(file.size).forEach((id, i) =>
        batch.set(doc(ref, "pages", id), {
          content: Bytes.fromUint8Array(
            data.subarray(i * chunk, (i + 1) * chunk),
          ),
        }),
      );
      await batch.commit();
      title("");
      close();
    } catch {
      fail(
        "Upload failed. Choose a readable, unlocked PDF and check your connection.",
      );
    } finally {
      wait(false);
    }
  }
  async function remove(entry: Entry) {
    if (!confirm("Delete " + entry.name + " and its PDF permanently?")) return;
    wait(true);
    fail("");
    try {
      const ref = doc(db, "records", entry.id);
      const batch = writeBatch(db);
      for (const id of parts(entry.size)) batch.delete(doc(ref, "pages", id));
      batch.delete(ref);
      await batch.commit();
    } catch {
      fail("Could not delete the PDF.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section>
        <h2>Saved PDFs</h2>
        {!entries.length && (
          <p>No documents yet. Upload a PDF to read it here.</p>
        )}
        {entries.map((entry) => (
          <div className="row" key={entry.id}>
            <FileText />
            <button className="detail" onClick={() => show(entry)}>
              {entry.name}
              <small>PDF · {Math.ceil(entry.size / 1000)} KB</small>
            </button>
            <button className="link" onClick={() => show(entry)}>
              Open
            </button>
            <button
              disabled={busy}
              aria-label={"Delete " + entry.name}
              onClick={() => remove(entry)}
            >
              <Trash2 size={17} />
            </button>
          </div>
        ))}
        {!adding && error && <p role="alert">{error}</p>}
      </section>
      {opened && (
        <Reader entry={opened} db={db} close={() => show(undefined)} />
      )}
      {adding && (
        <div className="shade">
          <form
            role="dialog"
            aria-label="Upload PDF"
            onSubmit={(e) => {
              e.preventDefault();
              upload(new FormData(e.currentTarget).get("pdf") as File);
            }}
          >
            <h2>
              Upload PDF
              <button
                type="button"
                aria-label="Close"
                disabled={busy}
                onClick={() => {
                  title("");
                  fail("");
                  close();
                }}
              >
                <X />
              </button>
            </h2>
            <label>
              PDF file (up to 6 MB)
              <input
                required
                type="file"
                accept=".pdf,application/pdf"
                name="pdf"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && !name.trim())
                    title(f.name.replace(/\.pdf$/i, "").slice(0, 100));
                }}
              />
            </label>
            <label>
              Document name
              <input
                required
                maxLength={100}
                value={name}
                onChange={(e) => title(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <footer>
              <button className="primary" disabled={busy}>
                {busy ? "Uploading…" : "Save PDF"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </>
  );
}
