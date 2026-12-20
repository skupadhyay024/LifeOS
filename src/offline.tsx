import type { Exercise, Session } from "./WorkoutMode";
import { useState } from "react";
import { days } from "./exercises";

export type Workout = {
  synced: number;
  exercises: Exercise[];
};

export async function workouts(
  uid: string,
  value?: Workout | null,
): Promise<Workout | undefined> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("lifeos-fitness", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("workouts");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<Workout | undefined>((resolve, reject) => {
      const tx = db.transaction(
        "workouts",
        value === undefined ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("workouts");
      const read = value === undefined ? store.get(uid) : undefined;
      if (value === null) store.delete(uid);
      else if (value) store.put(value, uid);
      tx.oncomplete = () => resolve(read?.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function Offline({
  saved,
  startWorkout,
  logout,
}: {
  startWorkout: (session: Session) => void;
  saved?: Workout | null;
  logout: () => void;
}) {
  const [day, select] = useState("");
  const available = days.filter((d) =>
    saved?.exercises.some((e) => e.day === d),
  );
  const chosen = available.includes(day) ? day : available[0];
  return (
    <main>
      <h1>Fitness</h1>
      <p role="status">Offline · Read only</p>
      {saved === undefined ? (
        <p>Opening saved workouts…</p>
      ) : !saved ? (
        <p>
          No workouts saved on this device. Connect to the internet to sync
          Fitness.
        </p>
      ) : (
        <>
          <p>Last synced {new Date(saved.synced).toLocaleString()}</p>
          {chosen ? (
            <>
              <label>
                Workout day
                <select value={chosen} onChange={(e) => select(e.target.value)}>
                  {available.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
              <button
                className="primary"
                onClick={() =>
                  startWorkout({ exercises: saved.exercises, day: chosen })
                }
              >
                Workout Mode
              </button>
              {saved.exercises
                .filter((e) => e.day === chosen)
                .map((e) => (
                  <section key={e.id}>
                    <h2>{e.name}</h2>
                    {e.image && (
                      <img
                        className="photo"
                        style={{ width: "100%", objectFit: "contain" }}
                        src={e.image}
                        alt={e.name}
                      />
                    )}
                  </section>
                ))}
            </>
          ) : (
            <p>No exercises in your last sync.</p>
          )}
        </>
      )}
      <button className="logout" onClick={logout}>
        Sign out
      </button>
    </main>
  );
}
