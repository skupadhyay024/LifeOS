import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Mic, Volume2, X } from "lucide-react";
import { days } from "./exercises";

export type Exercise = {
  id: string;
  name: string;
  day: string;
  image?: string;
  sets?: number;
  reps?: number;
  rest?: number;
  instructions?: string;
};
export type Session = { exercises: Exercise[]; day?: string };
export const defaults = { sets: 3, reps: 10, rest: 60 };

function useVoice(finished: boolean, command: (text: string) => void) {
  const [enabled, toggle] = useState(false);
  const [message, notify] = useState("");
  const current = useRef(command);
  current.current = command;
  const Recognition =
    (window as any).SpeechRecognition ??
    (window as any).webkitSpeechRecognition;
  useEffect(() => {
    if (finished) {
      toggle(false);
      return;
    }
    if (!enabled || !Recognition) return;
    const mic = new Recognition();
    mic.lang = "en-IN";
    mic.continuous = true;
    let active = true;
    let retry: number;
    function stop() {
      if (!active) return;
      active = false;
      toggle(false);
      notify("Voice unavailable. Check microphone access and connection.");
    }
    function start() {
      try {
        mic.start();
      } catch {
        stop();
      }
    }
    mic.onresult = (e: any) => {
      if (!active || window.speechSynthesis?.speaking) return;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal)
          current.current(
            e.results[i][0].transcript
              .trim()
              .toLowerCase()
              .replace(/[.!?]+$/, ""),
          );
      }
    };
    mic.onerror = (e: any) => {
      if (e.error !== "no-speech") stop();
    };
    mic.onend = () => {
      if (active) retry = window.setTimeout(start, 400);
    };
    const hide = () => {
      if (document.hidden) toggle(false);
    };
    document.addEventListener("visibilitychange", hide);
    start();
    return () => {
      active = false;
      clearTimeout(retry);
      document.removeEventListener("visibilitychange", hide);
      mic.abort();
    };
  }, [enabled, Recognition, finished]);
  return {
    enabled,
    message: Recognition
      ? message
      : "Voice navigation unavailable in this browser.",
    available: !!Recognition,
    toggle: () => {
      notify("");
      toggle(!enabled);
    },
  };
}

export default function WorkoutMode({
  session,
  close,
}: {
  session: Session;
  close: () => void;
}) {
  const available = days.filter((d) =>
    session.exercises.some((e) => e.day === d),
  );
  const today = days[(new Date().getDay() + 6) % 7];
  const [day, choose] = useState(
    session.day ?? (available.includes(today) ? today : available[0]),
  );
  const exercises = session.exercises.filter((e) => e.day === day);
  const [expanded, expand] = useState(false);
  const [index, select] = useState(0);
  const [round, setRound] = useState(1);
  const [deadline, restUntil] = useState(0);
  const [seconds, count] = useState(0);
  const [finished, finish] = useState(false);
  const [audio, sound] = useState(false);
  const [speechError, warn] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const exercise = exercises[index];
  const {
    sets = defaults.sets,
    reps = defaults.reps,
    rest = defaults.rest,
    instructions,
  } = exercise;
  const last = index === exercises.length - 1;
  function move(next: number) {
    if (next < 0 || next >= exercises.length) return;
    expand(false);
    restUntil(0);
    select(next);
    setRound(1);
    finish(false);
  }
  function advance() {
    restUntil(0);
    if (round < sets) setRound(round + 1);
    else if (!last) move(index + 1);
    else finish(true);
  }
  function complete() {
    if (deadline || finished) return;
    expand(false);
    if (!rest || (last && round === sets)) advance();
    else {
      count(rest);
      restUntil(Date.now() + rest * 1000);
    }
  }
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      count(left);
      if (!left) advance();
    };
    const timer = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => {
      el.close();
      window.speechSynthesis?.cancel();
    };
  }, []);
  const cue = finished
    ? "Workout complete."
    : deadline
      ? "Rest for " + rest + " seconds."
      : exercise.name +
        ". Set " +
        round +
        " of " +
        sets +
        ". " +
        reps +
        " repetitions. " +
        (instructions || "");
  function speak() {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(cue);
    utterance.onerror = (e) => {
      if (!["canceled", "interrupted"].includes(e.error))
        warn("Speech unavailable. Check your device voices.");
    };
    warn("");
    synth.speak(utterance);
  }
  useEffect(() => {
    if (audio) speak();
    else window.speechSynthesis?.cancel();
  }, [audio, cue, exercise.id, day]);
  const voice = useVoice(finished, (text) => {
    if (finished) return;
    if (text === "next" || text === "next exercise") move(index + 1);
    if (text === "previous" || text === "previous exercise") move(index - 1);
    if (text === "done" || text === "set complete") complete();
    if (text === "skip rest" && deadline) advance();
    if (text === "repeat") speak();
  });
  return (
    <dialog
      ref={dialog}
      className="workout"
      aria-label="Workout Mode"
      onCancel={close}
    >
      <div className="workout-body">
        <div className="workout-bar">
          <select
            aria-label="Workout day"
            value={day}
            onChange={(e) => {
              choose(e.target.value);
              move(0);
            }}
          >
            {available.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <span>
            {index + 1} / {exercises.length}
          </span>
          <button onClick={close} aria-label="Exit workout">
            <X /> Exit
          </button>
        </div>
        {finished ? (
          <div className="workout-end">
            <h1>Workout complete</h1>
            <p>
              {day} · {exercises.length} exercises
            </p>
            <button onClick={close}>Finish</button>
          </div>
        ) : (
          <>
            <div className="workout-media">
              {exercise.image && (
                <button
                  className={
                    expanded ? "workout-picture expanded" : "workout-picture"
                  }
                  aria-label={
                    expanded
                      ? "Close full screen image"
                      : "View full screen image"
                  }
                  onClick={() => expand(!expanded)}
                >
                  <img
                    key={exercise.id}
                    src={exercise.image}
                    alt={exercise.name}
                  />
                  {expanded && <X />}
                </button>
              )}
              {deadline > 0 && (
                <div className="rest">
                  <span>Rest</span>
                  <strong>
                    {Math.floor(seconds / 60)}:
                    {String(seconds % 60).padStart(2, "0")}
                  </strong>
                  <span>
                    Up next ·{" "}
                    {round < sets
                      ? "Set " + (round + 1)
                      : exercises[index + 1]?.name}
                  </span>
                </div>
              )}
            </div>
            <div className="workout-info">
              <h2>{exercise.name}</h2>
              <b>
                Set {round} of {sets} · {reps} reps
              </b>
              {instructions && <p>{instructions}</p>}
            </div>
            <div className="workout-bar">
              <button
                disabled={!window.speechSynthesis}
                aria-pressed={audio}
                onClick={() => sound(!audio)}
              >
                <Volume2 size={18} /> Speech {audio ? "on" : "off"}
              </button>
              <button
                disabled={!voice.available}
                aria-pressed={voice.enabled}
                onClick={voice.toggle}
              >
                <Mic size={18} /> Voice {voice.enabled ? "on" : "off"}
              </button>
            </div>
            <small>
              {speechError ||
                voice.message ||
                (voice.enabled
                  ? "Say “next”, “previous”, “done”, “skip rest” or “repeat”."
                  : "Voice navigation may use your browser’s online speech service.")}
            </small>
            <button
              aria-label={
                deadline
                  ? "Skip rest"
                  : last && round === sets
                    ? "Finish workout"
                    : "Complete set"
              }
              className="complete-set"
              onClick={deadline ? advance : complete}
            >
              {deadline
                ? "Skip rest"
                : last && round === sets
                  ? "Finish workout"
                  : "Complete set" + (rest ? " · " + rest + "s rest" : "")}
            </button>
            <div className="workout-bar movement">
              <button disabled={!index} onClick={() => move(index - 1)}>
                <ChevronLeft />
                Previous
              </button>
              <button disabled={last} onClick={() => move(index + 1)}>
                Next
                <ChevronRight />
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
