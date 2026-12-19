import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  onSnapshot,
  type Firestore,
} from "firebase/firestore";
import Page from "./page";
import "./globals.css";
const root = createRoot(document.getElementById("root")!);
function Login({ auth, db }: { auth: Auth; db: Firestore }) {
  const [user, login] = useState<User | null | undefined>(),
    [rows, set] = useState<any[] | null>(null),
    [error, fail] = useState("");
  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        login(u);
        set(null);
        fail("");
      }),
    [auth],
  );
  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      collection(db, "records"),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites)
          set(snapshot.docs.map((d) => ({ ...d.data(), id: d.id })));
      },
      (e) => {
        set(null);
        fail(
          e.code === "permission-denied"
            ? "Access denied. Use the Google account selected during deployment."
            : "Unable to read records. Check your Firestore configuration and reload.",
        );
      },
    );
  }, [user, db]);
  async function enter() {
    fail("");
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth, provider);
    } catch (e: any) {
      fail(
        "Google sign-in failed (" +
          e.code +
          "). Allow pop-ups and check Firebase Authentication → Authorized domains.",
      );
    }
  }
  if (user && rows)
    return <Page db={db} rows={rows} logout={() => signOut(auth)} />;
  return (
    <main className="login">
      <section>
        <h1>LifeOS</h1>
        <p>
          {user === undefined
            ? "Checking sign-in…"
            : user
              ? error || "Connecting to your database…"
              : "Your personal planner"}
        </p>
        {!user && error && <p role="alert">{error}</p>}
        {user ? (
          <button className="primary" onClick={() => signOut(auth)}>
            Sign out
          </button>
        ) : (
          user === null && (
            <button className="primary" onClick={enter}>
              Sign in with Google
            </button>
          )
        )}
      </section>
    </main>
  );
}
async function boot() {
  const res = await fetch("/__/firebase/init.json", { cache: "no-store" });
  if (!res.ok) throw Error();
  const config = await res.json();
  if (!config.projectId || !config.apiKey) throw Error();
  const app = initializeApp(config);
  root.render(<Login auth={getAuth(app)} db={getFirestore(app)} />);
}
boot().catch(() =>
  root.render(
    <main>
      Could not load Firebase. Check your internet connection and Firebase
      Hosting setup.
    </main>,
  ),
);
