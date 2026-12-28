"use client";

import { useId, useMemo, useState } from "react";

export type ComboOption = { value: string; label: string; hint?: string };

/** A searchable select. Submits the chosen value through a hidden input. */
export function Combobox({
  name,
  options,
  defaultValue,
  required,
  placeholder = "Type to search…",
  onChange,
}: {
  name: string;
  options: ComboOption[];
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  onChange?: (value: string) => void;
}) {
  const initial = options.find((o) => o.value === defaultValue);
  const [value, setValue] = useState(initial?.value ?? "");
  const [text, setText] = useState(initial?.label ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();

  const matches = useMemo(() => {
    const t = text.trim().toLowerCase();
    const list = t && text !== options.find((o) => o.value === value)?.label ? options.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(t)) : options;
    return list.slice(0, 50);
  }, [text, options, value]);

  function choose(o: ComboOption) {
    setValue(o.value);
    setText(o.label);
    setOpen(false);
    onChange?.(o.value);
  }

  return (
    <div className="combo">
      <input type="hidden" name={name} value={value} />
      <input
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        required={required}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          setValue("");
          setOpen(true);
          setActive(0);
          onChange?.("");
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(matches.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter" && open && matches[active]) {
            e.preventDefault();
            choose(matches[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {open && matches.length > 0 && (
        <ul className="combo-list" id={listId} role="listbox">
          {matches.map((o, i) => (
            <li
              key={o.value}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(o);
              }}
            >
              {o.label}
              {o.hint && <small>{o.hint}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
