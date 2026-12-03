import { useEffect, useRef, type ReactNode } from "react";
import { X, CalendarDays, Sun, Moon, Sunset } from "lucide-react";
import { Button } from "./ui/button";
import type { Tone } from "../domain/model";
export function Title({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-title">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  );
}
export function Panel({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <header className="panel-head">
        <h2>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}
export function Pill({
  children,
  tone = "teal",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={"pill " + tone}>{children}</span>;
}
export function BadgeIcon({
  tone = "teal",
  night = false,
}: {
  tone?: Tone;
  night?: boolean;
}) {
  const Icon = night ? Moon : tone === "amber" ? Sun : Sunset;
  return (
    <span className={"shift-icon " + tone}>
      <Icon size={18} />
    </span>
  );
}
export function Avatar({ name }: { name: string }) {
  const n = name.replace(/^Dr\.?\s+/i, "");
  const initials = n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return (
    <span className={"avatar a" + (n.charCodeAt(0) % 5)} aria-hidden>
      {initials}
    </span>
  );
}
export function Empty({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <CalendarDays size={26} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <header>
        <h2>{title}</h2>
        <Button variant="ghost" size="icon" aria-label="Close" onClick={close}>
          <X size={18} />
        </Button>
      </header>
      {children}
    </dialog>
  );
}
export function FormActions({
  close,
  label = "Save changes",
}: {
  close: () => void;
  label?: string;
}) {
  return (
    <footer className="form-actions">
      <Button type="button" variant="outline" onClick={close}>
        Cancel
      </Button>
      <Button type="submit">{label}</Button>
    </footer>
  );
}
