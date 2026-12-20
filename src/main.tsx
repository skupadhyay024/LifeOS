/// <reference types="vite/client" />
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
import { Offline, workouts, type Workout } from "./offline";
import WorkoutMode, { type Session } from "./WorkoutMode";
import Page from "./page";
import "./globals.css";
const root = createRoot(document.getElementById("root")!);
const shell =
  import.meta.env.PROD && "serviceWorker" in navigator
    ? navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then(() => navigator.serviceWorker.ready)
        .then(() => true)
        .catch(() => false)
    : Promise.resolve(false);

function Login({ auth, db }: { auth: Auth; db: Firestore }) {
  const [session, startWorkout] = useState<Session>();
  const [online, connect] = useState(navigator.onLine);
  const [saved, cache] = useState<Workout | null>();
  const [ready, markReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    shell.then(markReady);
    const update = () => {
      connect(navigator.onLine);
      if (!navigator.onLine) set(null);
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const [user, login] = useState<User | null | undefined>(),
    [rows, set] = useState<any[] | null>(null),
    [error, fail] = useState("");
  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        startWorkout(undefined);
        cache(undefined);
        setStorageError(false);
        login(u);
        set(null);
        fail("");
      }),
    [auth],
  );
  useEffect(() => {
    if (!user) return;
    let active = true;
    const uid = user.uid;
    workouts(uid)
      .then((data) => {
        if (active) cache(data ?? null);
      })
      .catch(() => {
        if (active) cache(null);
      });
    if (!online)
      return () => {
        active = false;
      };
    const stop = onSnapshot(
      collection(db, "records"),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (
          !snapshot.metadata.fromCache &&
          !snapshot.metadata.hasPendingWrites
        ) {
          const records: any[] = snapshot.docs.map((d) => ({
            ...d.data(),
            id: d.id,
          }));
          set(records);
          fail("");
          const data: Workout = {
            synced: Date.now(),
            exercises: records
              .filter((r) => r.k === 1)
              .map(
                ({ id, name, day, image, sets, reps, rest, instructions }) => ({
                  id,
                  name,
                  day,
                  image,
                  sets,
                  reps,
                  rest,
                  instructions,
                }),
              ),
          };
          workouts(uid, data)
            .then(() => {
              if (active) {
                cache(data);
                setStorageError(false);
              }
            })
            .catch(() => {
              if (active) setStorageError(true);
            });
        }
      },
      (e) => {
        set(null);
        if (e.code === "permission-denied") {
          startWorkout(undefined);
          cache(null);
          workouts(uid, null).catch(() => setStorageError(true));
        }
        fail(
          e.code === "permission-denied"
            ? "Access denied. Use the Google account selected during deployment."
            : "Unable to read records. Check your Firestore configuration and reload.",
        );
      },
    );
    return () => {
      active = false;
      stop();
    };
  }, [user, db, online]);
  async function logout() {
    if (!user) return;
    const uid = user.uid;
    try {
      await signOut(auth);
      await workouts(uid, null);
      if (navigator.onLine && import.meta.env.PROD) {
        // Refresh through the network-first navigation handler. Keep the
        // last working shell available if the connection drops on logout.
        if ("serviceWorker" in navigator)
          await navigator.serviceWorker
            .getRegistration()
            .then((r) => r?.update())
            .catch(() => {});
        location.reload();
      }
    } catch {
      fail(
        "Sign-out or local cleanup failed. Clear this site's data on this device.",
      );
    }
  }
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
  // A Shortcut can open this URL before Firebase restores the signed-in user.
  useEffect(() => {
    function launch() {
      if (location.hash !== "#workout" || !user || session) return;
      const exercises = online
        ? rows?.filter((r) => r.k === 1)
        : saved?.exercises;
      if (!exercises) return;
      history.replaceState(null, "", location.pathname + location.search);
      if (exercises.length) startWorkout({ exercises });
      else
        fail(
          "No exercises yet. Add an exercise in Fitness to start a workout.",
        );
    }
    launch();
    window.addEventListener("hashchange", launch);
    return () => window.removeEventListener("hashchange", launch);
  }, [online, rows, saved, user, session]);
  const mode =
    user && session ? (
      <WorkoutMode session={session} close={() => startWorkout(undefined)} />
    ) : null;
  if (user && !online)
    return (
      <>
        {mode}
        <Offline startWorkout={startWorkout} saved={saved} logout={logout} />
      </>
    );
  const status =
    (storageError
      ? "Could not save workouts offline"
      : ready && saved
        ? "Ready offline"
        : "Offline access not ready") +
    (saved ? " · Last synced " + new Date(saved.synced).toLocaleString() : "");
  if (user && rows)
    return (
      <>
        {mode}
        <Page
          launchError={error}
          startWorkout={startWorkout}
          db={db}
          rows={rows}
          logout={logout}
          status={status}
        />
      </>
    );
  return (
    <>
      {mode}
      <main className="login">
        <section>
          <h1>LifeOS</h1>
          <p>
            {user === undefined
              ? "Checking sign-in…"
              : user
                ? error || "Connecting to your database…"
                : online
                  ? "Your personal planner"
                  : "No offline session available. Connect to sign in and sync Fitness."}
          </p>
          {!user && error && <p role="alert">{error}</p>}
          {user ? (
            <button className="primary" onClick={logout}>
              Sign out
            </button>
          ) : (
            online &&
            user === null && (
              <button className="primary" onClick={enter}>
                Sign in with Google
              </button>
            )
          )}
        </section>
      </main>
    </>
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
