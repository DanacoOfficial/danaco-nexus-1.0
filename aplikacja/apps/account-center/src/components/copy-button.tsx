'use client';

import { useEffect, useRef, useState } from 'react';

const CONFIRMATION_MS = 2000;

/** Copies `value` to the clipboard and confirms it for a moment; `label` is read out for assistive technology. */
export function CopyButton({
  value,
  label,
  idle,
  done,
}: {
  value: string;
  label: string;
  idle: string;
  done: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <button
      type="button"
      aria-label={`${label}: ${value.slice(0, 40)}`}
      className="rounded-lg border border-line px-3 py-1 text-accent"
      onClick={() => {
        void navigator.clipboard
          .writeText(value)
          .then(() => {
            setCopied(true);
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => {
              setCopied(false);
            }, CONFIRMATION_MS);
          })
          .catch(() => {
            setCopied(false);
          });
      }}
    >
      <span aria-live="polite">{copied ? done : idle}</span>
    </button>
  );
}
