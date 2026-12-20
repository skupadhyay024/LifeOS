import ModuleOrder, { moduleOrder, type Preferences } from "./ModuleOrder";
import { defaults, type Session } from "./WorkoutMode";
import Documents from "./Documents";
import { days, compress } from "./exercises";
import BulkExercises from "./BulkExercises";
import { doc, setDoc, deleteDoc, type Firestore } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  Target,
  Bookmark,
  Handshake,
  Eye,
  EyeOff,
  Settings,
  FileText,
  ListChecks,
  ShoppingBasket,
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
const groceryCategories = ["Must Have", "Groceries", "Veggies", "Event"];
const groceryLabel = (category: string) =>
  category === "Must Have" ? "Must Haves" : category;
const tabs = [
    "Dashboard",
    "Fitness",
    "Nutrition",
    "Wealth",
    "Expenses",
    "Reminders",
    "Personal",
    "Groceries",
    "Documents",
    "Bookmarks",
    "Collab Tracker",
    "Action",
  ],
  icons = [
    LayoutGrid,
    Dumbbell,
    Apple,
    ChartNoAxesCombined,
    Wallet,
    Bell,
    ListChecks,
    ShoppingBasket,
    FileText,
    Bookmark,
    Handshake,
    Target,
  ],
  nouns = [
    "",
    "exercise",
    "item",
    "SIP",
    "expense",
    "reminder",
    "personal item",
    "grocery item",
    "PDF",
    "bookmark",
    "collab",
    "action",
  ];
// Persisted kind 11 is reserved for module preferences.
const actionTab = tabs.indexOf("Action");
const actionKind = 12;
// Card positions are stored by ID. Append new cards to keep saved orders stable.
const cards = [
  { name: "Forecast", module: 4 },
  { name: "Due next month", module: 4 },
  { name: "Next 3 reminders", module: 5 },
  { name: "Order Next", module: 7 },
  { name: "High priority actions", module: actionTab },
  { name: "Collabs due", module: 10 },
  { name: "Personal orders", module: 6 },
];
const cardNames = cards.map((card) => card.name);
const priorities = ["High", "Medium", "Low"];
function webURL(value: string) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
const privacyKey = "lifeos-hide-amounts";
function maskPreference() {
  try {
    return localStorage.getItem(privacyKey) === "true";
  } catch {
    return true;
  }
}
const ym = (d: Date) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
const fmt = (d: Date, o: any) => d.toLocaleDateString("en-GB", o);
export default function Page({
  db,
  rows,
  logout,
  launchError,
  startWorkout,
  status,
}: {
  db: Firestore;
  rows: any[];
  launchError?: string;
  startWorkout: (session: Session) => void;
  status: string;
  logout: () => void;
}) {
  const [masked, mask] = useState(maskPreference);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === privacyKey) mask(maskPreference());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function togglePrivacy() {
    mask(!masked);
    try {
      localStorage.setItem(privacyKey, String(!masked));
    } catch {
      err("Privacy preference could not be saved on this device.");
    }
  }
  const privacyButton = (
    <button type="button" className="privacy" onClick={togglePrivacy}>
      {masked ? <Eye size={18} /> : <EyeOff size={18} />}
      {masked ? "Show amounts" : "Hide amounts"}
    </button>
  );
  const cash = (n: number) =>
    masked
      ? "₹••••"
      : "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const sum = (a: any[]) =>
    cash(a.reduce((n, r) => n + Math.round(r.amount * 100), 0));

  const preferences = rows.find(
    (r) => r.id === "module-visibility" && r.k === 11,
  );
  const hidden: number[] = preferences?.hidden ?? [];
  const order = moduleOrder(tabs, preferences?.order);
  const visible = (i: number) => i === 0 || !hidden.includes(i);
  const [settings, configure] = useState<Preferences | null>(null);
  const dashboard: Preferences = {
    order: moduleOrder(cardNames, preferences?.dashboard?.order),
    hidden: preferences?.dashboard?.hidden ?? [4, 5, 6],
  };
  const shownCards = dashboard.order.filter(
    (id) => !dashboard.hidden.includes(id) && visible(cards[id].module),
  );
  const [layout, setLayout] = useState(dashboard);
  const [editingCards, editCards] = useState(false);
  function openSettings() {
    setLayout(dashboard);
    editCards(false);
    err("");
    configure({ hidden, order });
  }
  const [query, search] = useState("");
  const [addingPdf, addPdf] = useState(false);
  const [bulk, showBulk] = useState(false);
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
  useEffect(() => {
    if (hidden.includes(tab) && tab !== 0) {
      go(0);
      open(null);
      showBulk(false);
      addPdf(false);
    }
  }, [tab, hidden]);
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
  const actions =
    tab === actionTab || !tab
      ? items(actionKind).map((row) => ({ ...row, k: actionTab }))
      : [];
  const completed = actions.filter((row) => row.done);
  const collabs =
    tab === 10 ? items(10).sort((a, b) => Number(a.done) - Number(b.done)) : [];
  const sips = visible(3) ? items(3) : [];
  const forecast = (
    <div className="forecast">
      <div>Forecast · {label}</div>
      <dl>
        <div>
          <dt>Expenses</dt>
          <dd>{sum(expenses)}</dd>
        </div>
        {visible(3) && (
          <div>
            <dt>Monthly SIPs</dt>
            <dd>{sum(sips)}</dd>
          </div>
        )}
        <div>
          <dt>{visible(3) ? "Total" : "Expense total"}</dt>
          <dd>{sum([...expenses, ...sips])}</dd>
        </div>
      </dl>
      <small>Expenses still due · {sum(due)}</small>
    </div>
  );
  const add = (k: number) =>
    k === 8
      ? (open(null), go(8), addPdf(true))
      : open({
          k,
          month: period,
          done: false,
          ...((k === 6 || k === 7) && tab === k ? { name: query.trim() } : {}),
        });
  const shopping =
    tab === 6 || tab === 7
      ? items(tab).filter((r) =>
          r.name.toLowerCase().includes(query.trim().toLowerCase()),
        )
      : [];
  const selected = (!tab && visible(7) ? items(7) : shopping).filter(
    (r) => r.toOrder,
  );
  const groups = tab === 6 ? ["Personal items"] : groceryCategories;
  async function save(row: any, remove = false, file?: File) {
    if (busy || !navigator.onLine) return;
    wait(true);
    err("");
    try {
      const ref = doc(db, "records", row.id || crypto.randomUUID());
      if (remove) await deleteDoc(ref);
      else {
        const record = { ...row };
        if (row.k === actionTab) record.k = actionKind;
        delete record.id;
        delete record.status;
        if (row.k !== 4) delete record.month;
        if (row.k !== 4 && row.k !== 5 && row.k !== 10 && row.k !== actionTab)
          delete record.done;
        if (row.k === 1) {
          for (const field of ["sets", "reps", "rest"])
            record[field] = Number(record[field]);
        }
        if (record.amount) record.amount = Number(record.amount);
        if (file?.size) record.image = await compress(file);
        if (!navigator.onLine) return;
        await setDoc(ref, record);
      }
      if (tab === 4) pick(row.month);
      if ((row.k === 6 || row.k === 7) && edit) search("");
      open(null);
    } catch {
      err(
        "Could not save. Check your connection or try a smaller image. GIFs must be 750 KB or less.",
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
          {i === actionTab ? (
            <input
              className="order-check"
              aria-label={(r.done ? "Reopen " : "Complete ") + r.name}
              type="checkbox"
              checked={!!r.done}
              disabled={busy}
              onChange={() => save({ ...r, done: !r.done })}
            />
          ) : i === 6 || i === 7 ? (
            <input
              className="order-check"
              type="checkbox"
              aria-label={"Order " + r.name}
              checked={!!r.toOrder}
              disabled={busy}
              onChange={() => save({ ...r, toOrder: !r.toOrder })}
            />
          ) : r.image ? (
            <button onClick={() => open(r)}>
              <img src={r.image} alt={r.name} />
            </button>
          ) : (
            <span className={"tile t" + i}>
              <Icon size={19} />
            </span>
          )}
          {i === 9 && webURL(r.url) ? (
            <a
              className="detail bookmark"
              href={webURL(r.url)!}
              target="_blank"
              rel="noopener noreferrer"
            >
              {r.name}
              <ArrowUpRight size={15} />
              <small>{r.url}</small>
            </a>
          ) : (
            <button className="detail" onClick={() => open(r)}>
              {r.name}
              <small>
                {i === actionTab
                  ? r.nextStep
                  : i === 5
                    ? fmt(new Date(r.at), {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                        hour12: true,
                      })
                    : i === 2
                      ? [
                          r.category,
                          r.dose,
                          r.protein !== undefined && r.protein !== ""
                            ? r.protein + " g protein"
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : i === 7
                        ? groceryLabel(r.category)
                        : r.day || r.category}
              </small>
            </button>
          )}
          {r.amount && <b>{cash(Math.round(r.amount * 100))}</b>}
          {i === 2 ? (
            <button
              disabled={busy}
              aria-label={"Change availability for " + r.name}
              className={
                r.availability === "Available" ? "status done" : "status"
              }
              onClick={() =>
                save({
                  ...r,
                  availability:
                    r.availability === "Available"
                      ? "Not Available"
                      : "Available",
                })
              }
            >
              {r.availability || "Set status"}
            </button>
          ) : i === 4 || i === 5 || i === 10 ? (
            <button
              disabled={busy}
              className={r.done ? "status done" : "status"}
              aria-label={"Change status for " + r.name}
              onClick={() => save({ ...r, done: !r.done })}
            >
              {r.done ? (i === 10 ? "Closed" : "Complete") : "Due"}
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
          onClick={() =>
            i === 2 || i === 7 ? open({ k: i, category: group }) : add(i)
          }
        >
          <Plus size={16} /> Add {nouns[i]}
        </button>
      </div>
    );
  }
  function panel(i: number, a: any[], title: string) {
    const Icon = icons[i];
    return (
      <details className="dashboard-panel" key={i}>
        <summary>
          <Icon size={20} />
          <span>{title}</span>
          {i === 5 && late > 0 && <small>{late} overdue</small>}
          <b>{a.length}</b>
          <ChevronRight size={18} />
        </summary>
        <div className="panel-content">
          {!a.length && [7, 6, 10, actionTab].includes(i) ? (
            <small>
              {i === 7
                ? "No groceries selected for your next order."
                : i === 6
                  ? "No personal items selected."
                  : i === 10
                    ? "No collaborations due."
                    : "No high priority actions."}
            </small>
          ) : (
            list(a, i)
          )}
          <button className="link" onClick={() => go(i)}>
            View all <ChevronRight size={16} />
          </button>
        </div>
      </details>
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
          {order.map((i) => {
            const t = tabs[i];
            if (!visible(i)) return null;
            const Icon = icons[i];
            return (
              <button
                key={t}
                className={tab === i ? "active" : ""}
                onClick={() => {
                  search("");
                  go(i);
                  pick("");
                }}
              >
                <Icon size={18} />
                {i === 10 ? "Collabs" : t}
              </button>
            );
          })}
          <button onClick={openSettings}>
            <Settings size={18} />
            Settings
          </button>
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
            <h1>
              {tab === 7
                ? "Groceries"
                : tab === 6
                  ? "Personal checklist"
                  : tabs[tab]}
            </h1>
          </div>
          {[0, 3, 4, 10].includes(tab) && privacyButton}
          {(tab !== 0 || tabs.some((_, i) => i > 0 && visible(i))) && (
            <button
              className="primary"
              onClick={() => (tab ? add(tab) : open({ k: 0 }))}
            >
              <Plus size={19} />{" "}
              {tab === 8 ? "Upload PDF" : "Add " + (nouns[tab] || "new")}
            </button>
          )}
        </div>
        {launchError && !tab && <p role="alert">{launchError}</p>}
        {tab === 1 && (
          <div className="fitness-tools">
            <small role="status">{status}</small>
            {items(1).length > 0 && (
              <button
                className="primary"
                onClick={() => startWorkout({ exercises: items(1) })}
              >
                <Dumbbell size={18} />
                Workout Mode
              </button>
            )}
            <button className="link" onClick={() => showBulk(true)}>
              <Plus size={17} />
              Bulk upload
            </button>
          </div>
        )}
        {tab === 8 && (
          <Documents
            db={db}
            entries={items(8)}
            adding={addingPdf}
            close={() => addPdf(false)}
          />
        )}
        {bulk && <BulkExercises db={db} close={() => showBulk(false)} />}
        {error && !edit && <p role="alert">{error}</p>}
        {!tab ? (
          <>
            {!shownCards.length && (
              <section>
                <h2>No dashboard cards selected</h2>
                <p>
                  Choose a module from the menu or use Settings to show more.
                </p>
                <button
                  className="link"
                  onClick={() => {
                    openSettings();
                    editCards(true);
                  }}
                >
                  Customize dashboard
                </button>
              </section>
            )}
            <div className="dashboard-grid">
              {shownCards.map((id) => {
                const { module, name } = cards[id];
                if (id === 0)
                  return (
                    <article key="forecast">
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
                        <path
                          fill="#8972d4"
                          d="M0 240Q160 115 354 167T700 104V240"
                        />
                        <path
                          fill="#6752b5"
                          d="M0 240Q280 240 429 174T700 167V240"
                        />
                        <path
                          fill="#47368e"
                          d="M100 240Q311 158 470 207T700 171V240"
                        />
                        <path
                          d="M315 70q9-5 17 3 7-10 17-9m-4 24q6-3 12 2 5-7 12-6"
                          fill="none"
                          stroke="#433579"
                          strokeWidth="3"
                        />
                      </svg>
                      {forecast}
                      <button onClick={() => go(4)}>
                        View forecast <ArrowUpRight size={17} />
                      </button>
                    </article>
                  );
                const entries =
                  module === 4
                    ? due
                    : module === 5
                      ? upcoming
                      : module === 7
                        ? selected
                        : module === actionTab
                          ? actions.filter(
                              (row) => !row.done && row.priority === "High",
                            )
                          : module === 10
                            ? items(10).filter((row) => !row.done)
                            : items(6).filter((row) => row.toOrder);
                return panel(module, entries, name);
              })}
            </div>
          </>
        ) : (
          <>
            {tab === actionTab && (
              <>
                <small>
                  Check an action to mark it complete. Tap its name to edit the
                  next step or priority.
                </small>
                {!actions.length && (
                  <section>
                    <h2>Next steps</h2>
                    <p>
                      Start with a goal like upskilling and choose one concrete
                      step to take next.
                    </p>
                    <button className="link" onClick={() => add(actionTab)}>
                      <Plus size={16} /> Add action
                    </button>
                  </section>
                )}
                {priorities.map((priority) => {
                  const pending = actions.filter(
                    (row) => !row.done && row.priority === priority,
                  );
                  return (
                    pending.length > 0 && (
                      <section key={priority}>
                        <h2>
                          {priority} priority ({pending.length})
                        </h2>
                        {list(pending, actionTab)}
                      </section>
                    )
                  );
                })}
                {completed.length > 0 && (
                  <section>
                    <h2>Completed ({completed.length})</h2>
                    {list(completed, actionTab)}
                  </section>
                )}
              </>
            )}
            {tab === 9 && (
              <section>
                <h2>Saved links</h2>
                {list(items(9), 9)}
              </section>
            )}
            {tab === 10 && (
              <>
                <div className="total" role="status">
                  Total due{" "}
                  <strong>{sum(collabs.filter((row) => !row.done))}</strong>
                </div>
                <section>
                  <h2>Collaborations</h2>
                  {list(collabs, 10)}
                </section>
              </>
            )}
            {(tab === 6 || tab === 7) && (
              <>
                <label>
                  Search{" "}
                  {tab === 6 ? "personal items" : "all grocery categories"}
                  <input
                    type="search"
                    placeholder="Search by name"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <small>
                  Check items to move them to Order Next. Uncheck them after
                  ordering.
                </small>
                {(tab === 7 || selected.length > 0) && (
                  <section>
                    <h2>
                      {tab === 7 ? "Order Next" : "Order next"} (
                      {selected.length})
                    </h2>
                    {selected.length ? (
                      list(selected, tab)
                    ) : (
                      <small>
                        {query.trim()
                          ? "No matching items to order."
                          : "No items selected."}
                      </small>
                    )}
                  </section>
                )}
                {tab === 7 && !shopping.length && query.trim() && (
                  <p role="status">
                    No matching items. Choose a category below to add one.
                  </p>
                )}
                {tab === 6 && !shopping.length && query.trim() && (
                  <section>
                    <h2>No matching items</h2>
                    <button className="link" onClick={() => add(tab)}>
                      Add “{query.trim()}”
                    </button>
                  </section>
                )}
                {groups.map((group) => {
                  const rest = shopping.filter(
                    (r) => !r.toOrder && (tab === 6 || r.category === group),
                  );
                  if (
                    !rest.length &&
                    tab === 6 &&
                    (shopping.length || query.trim())
                  )
                    return null;
                  return (
                    <section key={group}>
                      <h2>{groceryLabel(group)}</h2>
                      {tab === 7 && !rest.length ? (
                        <button
                          className="link"
                          onClick={() =>
                            open({ k: 7, category: group, name: query.trim() })
                          }
                        >
                          <Plus size={16} /> Add{" "}
                          {query.trim() || "grocery item"}
                        </button>
                      ) : (
                        list(rest, tab, group)
                      )}
                    </section>
                  );
                })}
              </>
            )}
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
            {tab === 3 && (
              <div className="total">
                Monthly SIP planned <strong>{sum(sips)}</strong>
              </div>
            )}
            {tab === 4 && <div className="total">{forecast}</div>}
            {tab < 6 &&
              (tab === 1
                ? days
                : tab === 2
                  ? ["Food", "Supplement"]
                  : [""]
              ).map((g) => {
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
              })}
          </>
        )}
        <button className="logout" onClick={logout}>
          Sign out
        </button>
      </main>
      {settings && (
        <div className="shade">
          <form
            role="dialog"
            aria-label="Settings"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy || !navigator.onLine) return;
              wait(true);
              err("");
              try {
                await setDoc(doc(db, "records", "module-visibility"), {
                  k: 11,
                  name: "Module visibility",
                  hidden: settings.hidden,
                  order: settings.order,
                  dashboard: layout,
                });
                configure(null);
              } catch {
                err(
                  "Could not save settings. Check your connection and try again.",
                );
              } finally {
                wait(false);
              }
            }}
          >
            <h2>
              Settings
              <button
                type="button"
                disabled={busy}
                aria-label="Close settings"
                onClick={() => {
                  err("");
                  configure(null);
                }}
              >
                <X />
              </button>
            </h2>
            {privacyButton}
            <small>
              Applies immediately on this device to Dashboard, Wealth, Expenses
              and Collabs.
            </small>
            <details className="siri-guide">
              <summary>Set up Siri for workouts</summary>
              <p>
                In Apple Shortcuts, create a shortcut named “Start LifeOS
                workout”. Add Open URLs and paste this link.
              </p>
              <input
                aria-label="Workout shortcut URL"
                readOnly
                value={location.origin + "/#workout"}
                onFocus={(e) => e.target.select()}
              />
              <p>
                Say “Siri, start LifeOS workout”. Sign in if prompted. Set up
                Voice Control in iPhone Settings → Accessibility, then say
                “Siri, turn on Voice Control”.
              </p>
              <p>
                Say “Tap Next”, “Tap Previous”, “Tap Complete set” or “Tap Skip
                rest”. Leave the in-app microphone off when using Voice Control.
              </p>
            </details>
            <div className="settings-switch">
              <button
                type="button"
                aria-pressed={!editingCards}
                onClick={() => editCards(false)}
              >
                Modules
              </button>
              <button
                type="button"
                aria-pressed={editingCards}
                onClick={() => editCards(true)}
              >
                Dashboard cards
              </button>
            </div>
            {editingCards ? (
              <ModuleOrder
                key="cards"
                names={cardNames}
                dashboard
                value={layout}
                change={setLayout}
                disabled={busy}
                unavailable={cards.flatMap((c, i) =>
                  settings.hidden.includes(c.module) ? [i] : [],
                )}
              />
            ) : (
              <ModuleOrder
                key="modules"
                names={tabs}
                value={settings}
                change={configure}
                disabled={busy}
              />
            )}
            {error && <p role="alert">{error}</p>}
            <footer className="settings-save">
              <button disabled={busy} className="primary">
                Save settings
              </button>
            </footer>
          </form>
        </div>
      )}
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
              if (masked && !edit.id && [3, 4, 10].includes(k))
                return err("Show amounts to enter a new amount.");
              let name = String(data.get("name")).trim();
              if (k === actionTab) {
                const step = String(data.get("nextStep") ?? "").trim();
                if (!step) return err("Enter your next step.");
                data.set("nextStep", step);
              }
              if (k === 9) {
                const url = webURL(String(data.get("url")).trim());
                if (!url)
                  return err(
                    "Enter a website URL starting with https:// or http://.",
                  );
                data.set("url", url);
                data.set("label", name);
                if (!name) name = new URL(url).hostname.slice(0, 100);
              }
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
                  ...(k === 6 || k === 7
                    ? { toOrder: data.has("toOrder") }
                    : {}),
                  done:
                    k === actionTab
                      ? edit.done
                      : data.get("status") ===
                        (k === 10 ? "Closed" : "Complete"),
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
              order
                .filter((i) => i > 0 && visible(i))
                .map((i) => (
                  <button
                    type="button"
                    className="choice"
                    key={i}
                    onClick={() => add(i)}
                  >
                    {tabs[i]} <ChevronRight size={18} />
                  </button>
                ))
            ) : (
              <>
                <label>
                  {k === actionTab
                    ? "Goal"
                    : k === 9
                      ? "Name (optional)"
                      : k === 10
                        ? "Collab name"
                        : k === 3
                          ? "Fund name"
                          : k === 1
                            ? "Exercise name"
                            : "Name"}
                  <input
                    placeholder={
                      k === actionTab ? "e.g. Upskilling" : undefined
                    }
                    required={k !== 9}
                    name="name"
                    maxLength={100}
                    defaultValue={k === 9 ? edit.label : edit.name}
                  />
                </label>
                {k === actionTab && (
                  <>
                    <label>
                      Next step
                      <input
                        required
                        name="nextStep"
                        maxLength={300}
                        defaultValue={edit.nextStep}
                        placeholder="e.g. Finish the first Python lesson"
                      />
                    </label>
                    <label>
                      Priority
                      <select
                        name="priority"
                        defaultValue={edit.priority ?? "Medium"}
                      >
                        {priorities.map((priority) => (
                          <option key={priority}>{priority}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
                {k === 9 && (
                  <label>
                    URL
                    <input
                      required
                      type="url"
                      name="url"
                      placeholder="https://example.com"
                      defaultValue={edit.url}
                    />
                  </label>
                )}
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
                    <div className="workout-fields">
                      {(["sets", "reps", "rest"] as const).map((field) => (
                        <label key={field}>
                          {field === "rest"
                            ? "Rest (sec)"
                            : field === "sets"
                              ? "Sets"
                              : "Reps"}
                          <input
                            type="number"
                            inputMode="numeric"
                            required
                            name={field}
                            min={field === "rest" ? 0 : 1}
                            max={field === "rest" ? 3600 : 999}
                            defaultValue={edit[field] ?? defaults[field]}
                          />
                        </label>
                      ))}
                    </div>
                    <label>
                      Spoken instructions (optional)
                      <input
                        name="instructions"
                        maxLength={500}
                        defaultValue={edit.instructions}
                        placeholder="Add a cue for this exercise"
                      />
                    </label>
                    {edit.image && (
                      <img className="photo" src={edit.image} alt={edit.name} />
                    )}
                    <label>
                      {edit.image ? "Replace image or GIF" : "Image or GIF"}
                      <input
                        type="file"
                        required={!edit.image}
                        name="file"
                        accept="image/*"
                      />
                    </label>
                  </>
                )}
                {(k === 6 || k === 7) && (
                  <>
                    {k === 7 && (
                      <label>
                        Category
                        <select
                          name="category"
                          defaultValue={edit.category ?? "Groceries"}
                        >
                          {groceryCategories.map((category) => (
                            <option key={category} value={category}>
                              {groceryLabel(category)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="order-label">
                      <input
                        className="order-check"
                        type="checkbox"
                        name="toOrder"
                        defaultChecked={!!edit.toOrder}
                      />
                      Order Next
                    </label>
                  </>
                )}
                {k === 2 && (
                  <>
                    <label>
                      Status
                      <select
                        name="availability"
                        defaultValue={edit.availability || "Available"}
                      >
                        <option>Available</option>
                        <option>Not Available</option>
                      </select>
                    </label>
                    <label>
                      Intake dose
                      <input
                        name="dose"
                        maxLength={80}
                        placeholder="e.g. 1 scoop or 100 g"
                        defaultValue={edit.dose}
                      />
                    </label>
                    <label>
                      Protein per dose (g)
                      <input
                        name="protein"
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        defaultValue={edit.protein}
                      />
                    </label>
                    <label>
                      Type
                      <select name="category" defaultValue={edit.category}>
                        <option>Food</option>
                        <option>Supplement</option>
                      </select>
                    </label>
                  </>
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
                {(k === 3 || k === 4 || k === 10) && (
                  <>
                    {k !== 10 && (
                      <label>
                        Category
                        <input
                          name="category"
                          required
                          maxLength={60}
                          defaultValue={edit.category}
                        />
                      </label>
                    )}
                    {masked ? (
                      <div className="private-field">
                        <p>Amount · ₹••••</p>
                        <small>
                          {edit.id
                            ? "Saved amount stays unchanged."
                            : "Show amounts to enter a new amount."}
                        </small>
                        {privacyButton}
                      </div>
                    ) : (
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
                    )}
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
                {(k === 4 || k === 5 || k === 10) && (
                  <label>
                    Status
                    <select
                      name="status"
                      defaultValue={
                        edit.done ? (k === 10 ? "Closed" : "Complete") : "Due"
                      }
                    >
                      <option>Due</option>
                      <option>{k === 10 ? "Closed" : "Complete"}</option>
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
