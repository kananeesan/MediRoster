import { conflict } from "./constraints.ts";
export { conflict } from "./constraints.ts";
import { partnerMap, partnerResults, periodKey } from "./partners.ts";
import type { Data, Plan, Roster, Slot } from "./model.ts";
import { dates, HOUR, interval, weekday } from "./dates.ts";

export function emptyStats() {
  return { count: 0, hours: 0, holiday: 0, weekend: 0, night: 0 };
}
type Stats = ReturnType<typeof emptyStats>;
function addDuty(t: Stats, s: Slot) {
  t.count++;
  t.hours += (s.b - s.a) / HOUR;
  t.holiday += Number(Boolean(s.holiday));
  t.night += Number(s.night);
  t.weekend += Number([0, 6].includes(weekday(s.date)));
}
export function totals(slots: Slot[]) {
  const result = new Map<string, Stats>();
  for (const slot of slots)
    if (slot.doctor) {
      const t = result.get(slot.doctor) ?? emptyStats();
      addDuty(t, slot);
      result.set(slot.doctor, t);
    }
  return result;
}
export const allFinal = (d: Data) => d.history.flatMap((r) => r.slots);
function checkPeriod(data: Data, p: Plan) {
  const range = dates(p.start, p.end);
  if (!Number.isFinite(p.rest) || p.rest < 0 || p.rest > 168)
    throw Error("Choose 0 to 168 rest hours.");
  if (data.history.some((r) => r.start <= p.end && p.start <= r.end))
    throw Error("This period overlaps a finalized roster.");
  return range;
}
export function generate(data: Data, plan: Plan): Roster {
  const range = checkPeriod(data, plan);
  const doctors = data.doctors.filter(
    (d) => d.active && plan.doctorIds.includes(d.id),
  );
  if (!doctors.length || !data.shifts.length)
    throw Error("Choose at least one active doctor and one shift template.");
  const history = allFinal(data);

  const slots: Slot[] = [];
  for (const date of range) {
    const holiday = data.holidays.find((h) => h.date === date)?.name ?? "";
    for (const shift of data.shifts)
      for (let i = 0; i < shift.count; i++)
        slots.push({
          id: crypto.randomUUID(),
          date,
          holiday,
          doctor: "",
          name: shift.name,
          start: shift.start,
          end: shift.end,
          tone: shift.tone,
          night: shift.night,
          offSite: shift.offSite,
          ...interval(date, shift.start, shift.end),
        });
  }
  slots.sort((a, b) => a.a - b.a);
  const partners = partnerMap(data.partnerPairs);
  function assign(positions: Slot[], partners: Map<string, string>) {
    const load = totals(history.filter((s) => s.date < plan.start));
    const bookings = new Map(
      doctors.map((d) => [d.id, history.filter((s) => s.doctor === d.id)]),
    );
    const current = new Map<string, number>();
    const remaining = new Map<string, number>();
    const assignedHere = new Map<string, Set<string>>();
    for (const slot of positions) {
      if (!slot.offSite)
        remaining.set(
          periodKey(slot),
          (remaining.get(periodKey(slot)) ?? 0) + 1,
        );
    }
    for (const slot of positions) {
      const key = periodKey(slot);
      if (!slot.offSite) remaining.set(key, (remaining.get(key) ?? 1) - 1);
      const weekend = [0, 6].includes(weekday(slot.date));
      function rank(id: string) {
        const t = load.get(id) ?? emptyStats();
        return [
          slot.holiday ? t.holiday : 0,
          t.count,
          slot.night ? t.night : 0,
          weekend ? t.weekend : 0,
          t.hours,
          current.get(id) ?? 0,
        ];
      }
      const eligible = doctors.filter(
        (d) => !conflict(d, slot, bookings.get(d.id)!, plan.rest),
      );
      const eligibleIds = new Set(eligible.map((d) => d.id));
      function preference(id: string) {
        const partner = partners.get(id);
        if (!partner || slot.offSite) return 0;
        if (assignedHere.get(key)?.has(partner)) return 2;
        return (remaining.get(key) ?? 0) > 0 && eligibleIds.has(partner)
          ? 1
          : 0;
      }
      eligible.sort((a, b) => {
        const x = rank(a.id),
          y = rank(b.id);
        for (let i = 0; i < x.length; i++)
          if (x[i] !== y[i]) return x[i] - y[i];
        return preference(b.id) - preference(a.id) || a.id.localeCompare(b.id);
      });
      const doc = eligible[0];
      if (!doc) continue;
      slot.doctor = doc.id;
      if (!slot.offSite && partners.has(doc.id)) {
        const group = assignedHere.get(key) ?? new Set<string>();
        group.add(doc.id);
        assignedHere.set(key, group);
      }
      const t = load.get(doc.id) ?? emptyStats();
      addDuty(t, slot);
      load.set(doc.id, t);
      current.set(doc.id, (current.get(doc.id) ?? 0) + 1);
      bookings.get(doc.id)!.push(slot);
    }
  }
  assign(slots, partners);
  // If tie-breaking left gaps, compare with the ordinary rotation before accepting them.
  if (partners.size && slots.some((s) => !s.doctor)) {
    const baseline = slots.map((s) => ({ ...s, doctor: "" }));
    assign(baseline, new Map());
    if (
      baseline.filter((s) => s.doctor).length >
      slots.filter((s) => s.doctor).length
    )
      return { ...plan, id: crypto.randomUUID(), names: {}, slots: baseline };
  }
  return { ...plan, id: crypto.randomUUID(), names: {}, slots };
}
export function issue(
  data: Data,
  roster: Roster,
  slot: Slot,
  others = [...allFinal(data), ...roster.slots],
) {
  if (!slot.doctor) return "Open position";
  if (!roster.doctorIds.includes(slot.doctor))
    return "Doctor is outside this roster team.";
  return conflict(
    data.doctors.find((d) => d.id === slot.doctor),
    slot,
    others,
    roster.rest,
  );
}
export function adjust(data: Data, changes: Record<string, string>): Data {
  if (!data.draft) throw Error("Open a draft first.");
  const slots = data.draft.slots.map((s) =>
    s.id in changes ? { ...s, doctor: changes[s.id] } : s,
  );
  const draft = { ...data.draft, slots };
  for (const s of slots.filter((s) => s.id in changes && s.doctor)) {
    const reason = issue(data, draft, s);
    if (reason) throw Error(reason);
  }
  return { ...data, draft };
}
export function finalize(data: Data): Data {
  const r = data.draft;
  if (!r) throw Error("Generate a draft first.");
  checkPeriod(data, r);
  const others = [...allFinal(data), ...r.slots];
  for (const s of r.slots) {
    const reason = issue(data, r, s, others);
    if (reason) throw Error(s.date + " · " + s.name + " · " + reason);
  }
  const names = Object.fromEntries(data.doctors.map((d) => [d.id, d.name]));
  return {
    ...data,
    history: [
      ...data.history,
      { ...r, names, partnerResults: partnerResults(data, r) },
    ],
    draft: null,
  };
}
export function clearDraft(data: Data, expectedId: string): Data {
  if (data.draft?.id !== expectedId)
    throw Error("The current roster changed. Reopen it before clearing.");
  return { ...data, draft: null };
}

export function deleteFinalizedRoster(data: Data, rosterId: string): Data {
  const history = data.history.filter((roster) => roster.id !== rosterId);
  if (history.length === data.history.length)
    throw Error("This roster is no longer in history.");
  return { ...data, history };
}
