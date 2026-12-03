import type { Doctor, Slot } from "./model.ts";
import { HOUR, iso, weekday } from "./dates.ts";

export function conflict(
  doctor: Doctor | undefined,
  slot: Slot,
  assigned: Slot[],
  rest: number,
): string {
  if (!doctor?.active) return "Doctor is inactive or no longer available.";
  for (const date of new Set([slot.date, iso(slot.b - 1)]))
    if (
      doctor.unavailable.includes(date) ||
      doctor.weekdaysOff.includes(weekday(date))
    )
      return "Doctor is unavailable on " + date + ".";
  for (const other of assigned) {
    if (slot.id === other.id || doctor.id !== other.doctor) continue;
    if (slot.a < other.b && other.a < slot.b) return "Shifts overlap.";
    if (slot.a < other.b + rest * HOUR && other.a < slot.b + rest * HOUR)
      return "Minimum rest is " + rest + " hours.";
  }
  return "";
}
