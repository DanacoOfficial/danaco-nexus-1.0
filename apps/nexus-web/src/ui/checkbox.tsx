// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/ui/checkbox.tsx
// Responsibility:   Implements checkbox.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pole wyboru ze stanem mieszanym (ui-kit, sekcja „Checkbox”).

import { forwardRef, useId, type ReactNode } from "react";
import { CheckIcon, MinusIcon } from "./icons";
import { cx, type BaseProps } from "./types";

export interface CheckboxProps extends BaseProps {
  checked: boolean | "mixed";
  onChange: (checked: boolean) => void;
  /** Etykieta: tekst albo fragment z odsyłaczem (klikalna, przypięta do pola). */
  label?: ReactNode;
  ariaLabel?: string;
  description?: string;
  disabled?: boolean;
  error?: string;
  /** Pole niepoprawne bez własnego komunikatu — komunikat stoi obok, wskazany przez `describedBy`. */
  invalid?: boolean;
  /** Identyfikatory elementów opisujących pole (na przykład wspólny komunikat błędu formularza). */
  describedBy?: string;
}

export const Checkbox = forwardRef<HTMLButtonElement, CheckboxProps>(function Checkbox(
  { checked, onChange, label, ariaLabel, description, disabled = false, error, invalid = false, describedBy, className, ...reszta },
  ref,
) {
  const id = useId();
  const opisane =
    [description ? `${id}-opis` : null, error ? `${id}-blad` : null, describedBy || null].filter(Boolean).join(" ") ||
    undefined;
  const mieszany = checked === "mixed";
  const oznaczony = checked === true;

  return (
    <div className={cx("flex flex-col", className)} style={{ gap: "var(--space-1)" }} {...reszta}>
      <div className="flex items-start" style={{ gap: "var(--space-2)" }}>
        <button
          ref={ref}
          type="button"
          id={id}
          role="checkbox"
          aria-checked={mieszany ? "mixed" : oznaczony}
          aria-label={label ? undefined : ariaLabel}
          aria-labelledby={label ? `${id}-etykieta` : undefined}
          aria-describedby={opisane}
          aria-invalid={error || invalid ? true : undefined}
          aria-disabled={disabled || undefined}
          disabled={disabled || undefined}
          onClick={() => !disabled && onChange(!oznaczony)}
          className={cx(
            "ui-kontrolka ui-przejscie ui-cel-dotyku relative grid shrink-0 place-items-center rounded-xs border",
            oznaczony || mieszany ? "border-accent-fill bg-accent-fill text-on-accent" : error || invalid ? "border-danger bg-app" : "border-line-control bg-app hover:border-muted",
          )}
          style={{ inlineSize: "var(--space-4)", blockSize: "var(--space-4)", marginBlockStart: "var(--space-0-5)" }}
        >
          {mieszany ? <MinusIcon size={12} /> : oznaczony ? <CheckIcon size={12} /> : null}
        </button>
        {label ? (
          <label id={`${id}-etykieta`} htmlFor={id} className="text-fg" style={{ font: "var(--text-style-body)" }}>
            {label}
          </label>
        ) : null}
      </div>
      {description ? (
        <p id={`${id}-opis`} className="text-muted" style={{ font: "var(--text-style-caption)", marginInlineStart: "var(--space-6)" }}>
          {description}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-blad`} className="text-danger" style={{ font: "var(--text-style-caption)" }}>
          {error}
        </p>
      ) : null}
    </div>
  );
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
