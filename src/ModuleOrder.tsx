import { useRef, useState, useEffect } from "react";
import { GripVertical, ChevronUp, ChevronDown } from "lucide-react";

export type Preferences = { order: number[]; hidden: number[] };
export function moduleOrder(names: string[], saved: unknown): number[] {
  const ids = names.map((_, i) => i);
  return [
    ...new Set([
      ...(Array.isArray(saved) ? saved.filter((i) => ids.includes(i)) : []),
      ...ids,
    ]),
  ];
}

export default function ModuleOrder({
  names,
  dashboard = false,
  unavailable = [],
  value,
  change,
  disabled,
}: {
  names: string[];
  dashboard?: boolean;
  unavailable?: number[];
  value: Preferences;
  change: (next: Preferences) => void;
  disabled: boolean;
}) {
  const { order, hidden } = value;
  const [notice, announce] = useState("");
  const [drag, setDrag] = useState<{
    from: number;
    to: number;
    offset: number;
    height: number;
  } | null>(null);
  const pointer = useRef<{
    id: number;
    y: number;
    start: number;
    form: HTMLFormElement;
    scroll: number;
    height: number;
    from: number;
  } | null>(null);
  function move(from: number, to: number) {
    if (disabled || from === to || to < 0 || to >= order.length) return;
    const next = order.slice();
    const [id] = next.splice(from, 1);
    next.splice(to, 0, id);
    change({ ...value, order: next });
    announce(names[id] + " moved to position " + (to + 1));
  }
  function position() {
    const { from, y, start, form, scroll, height } = pointer.current!;
    const offset = Math.max(
      -from * height,
      Math.min(
        (order.length - 1 - from) * height,
        y - start + form.scrollTop - scroll,
      ),
    );
    return { from, to: from + Math.round(offset / height), offset, height };
  }
  function cancel() {
    pointer.current = null;
    setDrag(null);
  }
  const dragging = !!drag;
  useEffect(() => {
    if (!dragging) return;
    const timer = window.setInterval(() => {
      const p = pointer.current;
      if (!p) return;
      const box = p.form.getBoundingClientRect();
      const delta = p.y < box.top + 45 ? -9 : p.y > box.bottom - 45 ? 9 : 0;
      if (delta) {
        p.form.scrollTop += delta;
        setDrag(position());
      }
    }, 20);
    return () => window.clearInterval(timer);
  }, [dragging]);
  return (
    <>
      <p>
        {dashboard
          ? "Drag cards or use the arrows to change their order. Uncheck a card to hide it. Cards from hidden modules stay hidden."
          : "Drag the handles or use the arrows to reorder modules. Uncheck a module to hide it without deleting records."}
      </p>
      <div className="module-list">
        {order.map((id, index) => {
          const name = names[id];
          const active = drag?.from === index;
          let offset = 0;
          if (drag) {
            if (active) offset = drag.offset;
            else if (index > drag.from && index <= drag.to)
              offset = -drag.height;
            else if (index < drag.from && index >= drag.to)
              offset = drag.height;
          }
          return (
            <div
              key={id}
              className={"module-row" + (active ? " moving" : "")}
              style={{ transform: "translateY(" + offset + "px)" }}
            >
              <button
                type="button"
                disabled={disabled}
                className="grip"
                aria-label={"Reorder " + name}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                    move(index, index + (e.key === "ArrowUp" ? -1 : 1));
                  } else if (e.key === "Escape") cancel();
                }}
                onPointerDown={(e) => {
                  if (e.button !== 0 || pointer.current) return;
                  const button = e.currentTarget,
                    form = button.form!;
                  button.setPointerCapture(e.pointerId);
                  pointer.current = {
                    id: e.pointerId,
                    y: e.clientY,
                    start: e.clientY,
                    form,
                    scroll: form.scrollTop,
                    height:
                      button.parentElement!.getBoundingClientRect().height,
                    from: index,
                  };
                  setDrag(position());
                }}
                onPointerMove={(e) => {
                  if (pointer.current?.id === e.pointerId) {
                    pointer.current.y = e.clientY;
                    setDrag(position());
                  }
                }}
                onPointerUp={(e) => {
                  if (pointer.current?.id === e.pointerId) {
                    pointer.current.y = e.clientY;
                    move(index, position().to);
                    cancel();
                  }
                }}
                onLostPointerCapture={(e) => {
                  if (pointer.current?.id === e.pointerId) cancel();
                }}
              >
                <GripVertical size={19} />
              </button>
              <label>
                <input
                  type="checkbox"
                  className="order-check"
                  disabled={disabled || (!dashboard && id === 0)}
                  checked={(!dashboard && id === 0) || !hidden.includes(id)}
                  onChange={(e) =>
                    change({
                      ...value,
                      hidden: e.target.checked
                        ? hidden.filter((i) => i !== id)
                        : [...hidden, id],
                    })
                  }
                />
                <span>
                  {name}
                  {unavailable.includes(id) && <small>Module hidden</small>}
                </span>
              </label>
              <button
                type="button"
                aria-label={"Move " + name + " up"}
                disabled={disabled || index === 0}
                onClick={() => move(index, index - 1)}
              >
                <ChevronUp size={18} />
              </button>
              <button
                type="button"
                aria-label={"Move " + name + " down"}
                disabled={disabled || index === order.length - 1}
                onClick={() => move(index, index + 1)}
              >
                <ChevronDown size={18} />
              </button>
            </div>
          );
        })}
      </div>
      <small role="status">{notice}</small>
      <div className="module-actions">
        <button
          type="button"
          className="link"
          disabled={disabled}
          onClick={() => change({ ...value, hidden: [] })}
        >
          Show all
        </button>
        <button
          type="button"
          className="link"
          disabled={disabled}
          onClick={() => change({ ...value, order: moduleOrder(names, []) })}
        >
          Reset order
        </button>
      </div>
    </>
  );
}
