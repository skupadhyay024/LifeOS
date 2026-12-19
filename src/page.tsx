import { doc, setDoc, deleteDoc, type Firestore } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  LayoutGrid,
  Dumbbell,
  Apple,
  ChartNoAxesCombined,
  Wallet,
  Bell,
  Plus,
  ArrowUpRight,
  CalendarDays,
  X,
  Check,
  Trash2,
  Pencil,
  Flower,
  ChevronRight,
} from "lucide-react";
const tabs = [
    "Dashboard",
    "Fitness",
    "Nutrition",
    "Wealth",
    "Expenses",
    "Reminders",
  ],
  icons = [LayoutGrid, Dumbbell, Apple, ChartNoAxesCombined, Wallet, Bell],
  nouns = ["", "exercise", "item", "SIP", "expense", "reminder"];
const days = "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(
  " ",
);
const cash = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const sum = (a: any[]) =>
  cash(a.reduce((n, r) => n + Math.round(r.amount * 100), 0));
const ym = (d: Date) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
const fmt = (d: Date, o: any) => d.toLocaleDateString("en-GB", o);
async function compress(f: File) {
  const img = new Image(),
    url = URL.createObjectURL(f);
  try {
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas"),
      ratio = Math.min(1, 880 / Math.max(img.width, img.height));
    c.width = img.width * ratio;
    c.height = img.height * ratio;
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    for (const quality of [0.82, 0.65, 0.45, 0.28]) {
      const jpg = c.toDataURL("image/jpeg", quality);
      if (jpg.length < 850000) return jpg;
    }
    throw Error("Image too large");
  } finally {
    URL.revokeObjectURL(url);
  }
}
export default function Page({
  db,
  rows,
  logout,
}: {
  db: Firestore;
  rows: any[];
  logout: () => void;
}) {
  const ready = true;
  const [tab, go] = useState(0),
    [edit, open] = useState<any>(),
    [now, time] = useState<Date>(),
    [month, pick] = useState(""),
    [busy, wait] = useState(false),
    [error, err] = useState("");
  useEffect(() => {
    const refresh = () => time(new Date());
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  if (!now) return <main>Opening LifeOS…</main>;
  const next = ym(new Date(now.getFullYear(), now.getMonth() + 1, 1)),
    period = tab === 4 && month ? month : next;
  const label = fmt(new Date(period + "-01T12:00"), {
    month: "long",
    year: "numeric",
  });
  const items = (k: number) =>
    rows
      .filter((r) => r.k === k && (k !== 4 || r.month === period))
      .sort((a, b) =>
        k === 5
          ? a.at.localeCompare(b.at)
          : k === 1
            ? days.indexOf(a.day) - days.indexOf(b.day)
            : k === 4
              ? Number(a.done) - Number(b.done)
              : a.name.localeCompare(b.name),
      );
  const expenses = items(4),
    due = expenses.filter((x) => !x.done),
    rem = items(5).filter((x) => !x.done),
    upcoming = rem
      .filter((x) => new Date(x.at).getTime() + 60000 > now.getTime())
      .slice(0, 3),
    late = rem.filter(
      (x) => new Date(x.at).getTime() + 60000 <= now.getTime(),
    ).length;
  const add = (k: number) => open({ k, month: period, done: false });
  async function save(row: any, remove = false, file?: File) {
    if (busy) return;
    wait(true);
    err("");
    try {
      const ref = doc(db, "records", row.id || crypto.randomUUID());
      if (remove) await deleteDoc(ref);
      else {
        const record = { ...row };
        delete record.id;
        delete record.status;
        if (row.k !== 4) delete record.month;
        if (row.k < 4) delete record.done;
        if (record.amount) record.amount = Number(record.amount);
        if (file?.size) record.image = await compress(file);
        await setDoc(ref, record);
      }
      if (tab === 4) pick(row.month);
      open(null);
    } catch {
      err(
        "Could not save. Check your connection or try a smaller JPEG or PNG.",
      );
    } finally {
      wait(false);
    }
  }
  const k = edit?.k;
  function list(a: any[], i: number, group = "") {
    const Icon = icons[i];
    return !ready ? (
      <p>Loading…</p>
    ) : a.length ? (
      a.map((r) => (
        <div className="row" key={r.id}>
          {r.image ? (
            <button onClick={() => open(r)}>
              <img src={r.image} alt={r.name} />
            </button>
          ) : (
            <span className={"tile t" + i}>
              <Icon size={19} />
            </span>
          )}
          <button className="detail" onClick={() => open(r)}>
            {r.name}
            <small>
              {i === 5
                ? fmt(new Date(r.at), {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  })
                : r.day || r.category}
            </small>
          </button>
          {r.amount && <b>{cash(Math.round(r.amount * 100))}</b>}
          {i >= 4 ? (
            <button
              disabled={busy}
              className={r.done ? "status done" : "status"}
              aria-label={"Change status for " + r.name}
              onClick={() => save({ ...r, done: !r.done })}
            >
              {r.done ? "Complete" : "Due"}
            </button>
          ) : (
            <button aria-label="Edit" onClick={() => open(r)}>
              <Pencil size={16} />
            </button>
          )}
        </div>
      ))
    ) : (
      <div className="empty">
        <span className={"tile t" + i}>
          <Icon />
        </span>
        <strong>
          {i === 5 && !tab
            ? "No upcoming reminders"
            : i === 4 && !tab
              ? "No expenses due"
              : i === 4
                ? "No expenses for " + label
                : "No entries yet"}
        </strong>
        <button
          className="link"
          onClick={() => (i === 2 ? open({ k: i, category: group }) : add(i))}
        >
          <Plus size={16} /> Add {nouns[i]}
        </button>
      </div>
    );
  }
  function panel(i: number, a: any[], title: string) {
    const Icon = icons[i];
    return (
      <section>
        <h2>
          <Icon size={21} />
          {title}
          <button className="link" onClick={() => go(i)}>
            View all <ChevronRight size={16} />
          </button>
        </h2>
        {list(a, i)}
        {i === 5 && late > 0 && (
          <button className="link" onClick={() => go(5)}>
            {late} overdue
          </button>
        )}
      </section>
    );
  }
  return (
    <>
      <header>
        <nav>
          <button className="brand" onClick={() => go(0)}>
            <Flower size={32} />
            LifeOS
          </button>
          {tabs.map((t, i) => {
            const Icon = icons[i];
            return (
              <button
                key={t}
                className={tab === i ? "active" : ""}
                onClick={() => {
                  go(i);
                  pick("");
                }}
              >
                <Icon size={18} />
                {t}
              </button>
            );
          })}
        </nav>
      </header>
      <main>
        <div className="heading">
          <div>
            <small className="date">
              <CalendarDays size={16} />
              {fmt(now, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </small>
            <h1>{tabs[tab]}</h1>
          </div>
          <button
            className="primary"
            onClick={() => (tab ? add(tab) : open({ k: 0 }))}
          >
            <Plus size={19} /> Add {nouns[tab] || "new"}
          </button>
        </div>
        {error && !edit && <p role="alert">{error}</p>}
        {!tab ? (
          <>
            <article>
              <svg
                viewBox="0 0 700 240"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <circle cx="492" cy="100" r="64" fill="#ffdfa4" />
                <path
                  fill="#b7a0ef"
                  d="M0 240Q180 193 300 143T510 132Q620 62 700 86V240"
                />
                <path fill="#8972d4" d="M0 240Q160 115 354 167T700 104V240" />
                <path fill="#6752b5" d="M0 240Q280 240 429 174T700 167V240" />
                <path fill="#47368e" d="M100 240Q311 158 470 207T700 171V240" />
                <path
                  d="M315 70q9-5 17 3 7-10 17-9m-4 24q6-3 12 2 5-7 12-6"
                  fill="none"
                  stroke="#433579"
                  strokeWidth="3"
                />
              </svg>
              <div>Expenses due · {label}</div>
              <strong>{ready ? sum(due) : "—"}</strong>
              <button onClick={() => go(4)}>
                View forecast <ArrowUpRight size={17} />
              </button>
            </article>
            <div className="grid">
              {panel(4, due, "Due next month")}
              {panel(5, upcoming, "Next 3 reminders")}
            </div>
          </>
        ) : (
          <>
            {tab === 4 && (
              <label>
                Forecast month
                <input
                  type="month"
                  value={period}
                  onChange={(e) => pick(e.target.value)}
                />
              </label>
            )}
            {(tab === 3 || tab === 4) && (
              <div className="total">
                {tab === 3 ? "Monthly SIP planned" : label + " · Due"}{" "}
                <strong>{ready ? sum(tab === 3 ? items(3) : due) : "—"}</strong>
                {tab === 4 && ready && (
                  <small>Forecast total {sum(expenses)}</small>
                )}
              </div>
            )}
            {(tab === 1 ? days : tab === 2 ? ["Food", "Supplement"] : [""]).map(
              (g) => {
                const a = items(tab).filter(
                  (r) => !g || r.day === g || r.category === g,
                );
                return g &&
                  !a.length &&
                  (items(tab).length || g !== days[0]) &&
                  tab === 1 ? null : (
                  <section key={g}>
                    <h2>
                      {(tab === 1 && !items(tab).length
                        ? "Weekly exercises"
                        : g) ||
                        (tab === 3
                          ? "Planned SIPs"
                          : tab === 4
                            ? "Expense forecast"
                            : "All reminders")}
                    </h2>
                    {list(a, tab, g)}
                  </section>
                );
              },
            )}
          </>
        )}
        <button className="logout" onClick={logout}>
          Sign out
        </button>
      </main>
      {edit && (
        <div className="shade">
          <form
            role="dialog"
            aria-label="Entry"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget),
                file = data.get("file") as File;
              data.delete("file");
              const name = String(data.get("name")).trim();
              if (
                !name ||
                (data.has("category") && !String(data.get("category")).trim())
              )
                return err("Please fill in all fields.");
              save(
                {
                  ...edit,
                  ...Object.fromEntries(data),
                  name,
                  done: data.get("status") === "Complete",
                },
                false,
                file,
              );
            }}
          >
            <h2>
              {k ? (edit.id ? "Edit " : "Add ") + nouns[k] : "Add new"}
              <button
                type="button"
                disabled={busy}
                aria-label="Close"
                onClick={() => {
                  open(null);
                  err("");
                }}
              >
                <X />
              </button>
            </h2>
            {!k ? (
              tabs.slice(1).map((t, i) => (
                <button
                  type="button"
                  className="choice"
                  key={t}
                  onClick={() => add(i + 1)}
                >
                  {t} <ChevronRight size={18} />
                </button>
              ))
            ) : (
              <>
                <label>
                  {k === 3 ? "Fund name" : k === 1 ? "Exercise name" : "Name"}
                  <input
                    required
                    name="name"
                    maxLength={100}
                    defaultValue={edit.name}
                  />
                </label>
                {k === 1 && (
                  <>
                    <label>
                      Day
                      <select name="day" defaultValue={edit.day}>
                        {days.map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                    </label>
                    {edit.image && (
                      <img className="photo" src={edit.image} alt={edit.name} />
                    )}
                    <label>
                      {edit.image ? "Replace image" : "Image"}
                      <input
                        type="file"
                        required={!edit.image}
                        name="file"
                        accept="image/*"
                      />
                    </label>
                  </>
                )}
                {k === 2 && (
                  <label>
                    Type
                    <select name="category" defaultValue={edit.category}>
                      <option>Food</option>
                      <option>Supplement</option>
                    </select>
                  </label>
                )}
                {k === 4 && (
                  <label>
                    Month
                    <input
                      required
                      type="month"
                      name="month"
                      defaultValue={edit.month}
                    />
                  </label>
                )}
                {(k === 3 || k === 4) && (
                  <>
                    <label>
                      Category
                      <input
                        name="category"
                        required
                        maxLength={60}
                        defaultValue={edit.category}
                      />
                    </label>
                    <label>
                      Amount (₹)
                      <input
                        type="number"
                        inputMode="decimal"
                        required
                        name="amount"
                        min=".01"
                        max="99999999999"
                        step=".01"
                        defaultValue={edit.amount}
                      />
                    </label>
                  </>
                )}
                {k === 5 && (
                  <label>
                    Date and time
                    <input
                      type="datetime-local"
                      name="at"
                      required
                      defaultValue={edit.at}
                    />
                  </label>
                )}
                {k >= 4 && (
                  <label>
                    Status
                    <select
                      name="status"
                      defaultValue={edit.done ? "Complete" : "Due"}
                    >
                      <option>Due</option>
                      <option>Complete</option>
                    </select>
                  </label>
                )}
                {error && <p role="alert">{error}</p>}
                <footer>
                  {edit.id && (
                    <button
                      disabled={busy}
                      type="button"
                      onClick={() =>
                        confirm("Delete " + edit.name + "?") && save(edit, true)
                      }
                    >
                      <Trash2 size={17} /> Delete
                    </button>
                  )}
                  <button className="primary" disabled={busy}>
                    {busy ? "Saving…" : "Save " + nouns[k]}
                  </button>
                </footer>
              </>
            )}
          </form>
        </div>
      )}
    </>
  );
}
