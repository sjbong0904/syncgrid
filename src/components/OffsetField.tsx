"use client";

import { useEffect, useRef, useState } from "react";
import { formatOffset, parseOffsetInput } from "@/lib/time";

type OffsetFieldProps = {
  offset: number;
  onCommit: (seconds: number) => void;
  /** Lets the tile keep its nudge buttons open while the field is being edited. */
  onEditingChange?: (editing: boolean) => void;
};

const SHARED =
  "h-6 w-20 rounded px-1 text-center font-mono text-[11px] tabular-nums";

/**
 * A video's offset. Reads as "+1:02:03.0"; click it to type a new one in
 * any common form (1:02:03, 1h2m3s, 62m, -5:00, 3723). Enter applies,
 * Esc cancels, an unreadable value is flagged instead of applied.
 */
export function OffsetField({ offset, onCommit, onEditingChange }: OffsetFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  function open() {
    setDraft(formatOffset(offset));
    setInvalid(false);
    setEditing(true);
    onEditingChange?.(true);
  }

  function close() {
    setEditing(false);
    setInvalid(false);
    onEditingChange?.(false);
  }

  function apply(): boolean {
    const seconds = parseOffsetInput(draft);
    if (seconds === null) {
      setInvalid(true);
      return false;
    }
    onCommit(seconds);
    close();
    return true;
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={open}
        aria-label={`Offset ${formatOffset(offset)}. Click to type a new offset`}
        title="Offset vs. master time · click to type, e.g. 1:02:03 or -5:00"
        className={`${SHARED} text-zinc-100 hover:bg-zinc-800`}
      >
        {formatOffset(offset)}
      </button>
    );
  }

  return (
    <input
      ref={inputRef}
      value={draft}
      onChange={(event) => {
        setDraft(event.target.value);
        setInvalid(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          apply();
        } else if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
      // Leaving the field applies a valid value and drops an invalid one.
      onBlur={() => {
        if (!apply()) close();
      }}
      inputMode="text"
      spellCheck={false}
      autoComplete="off"
      aria-label="Offset, for example 1:02:03 or -5:00"
      aria-invalid={invalid}
      placeholder="1:02:03"
      className={`${SHARED} border bg-zinc-950 text-zinc-100 outline-none ${
        invalid ? "border-rose-500" : "border-zinc-600 focus:border-zinc-400"
      }`}
    />
  );
}
