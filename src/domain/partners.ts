import type {
  Data,
  PartnerPair,
  PartnerResult,
  Roster,
  Slot,
} from "./model.ts";
import { conflict } from "./constraints.ts";

export function partnerMap(pairs: PartnerPair[] = []) {
  const partners = new Map<string, string>();
  for (const [first, second] of pairs) {
    partners.set(first, second);
    partners.set(second, first);
  }
  return partners;
}

export function setPartner(data: Data, id: string, selected: string): Data {
  const pairs = (data.partnerPairs ?? []).filter((pair) => !pair.includes(id));
  if (selected) {
    if (selected === id || !data.doctors.some((d) => d.id === selected))
      throw Error("Choose another doctor in the directory.");
    if (pairs.some((pair) => pair.includes(selected)))
      throw Error("That doctor already has a shift partner.");
    pairs.push([id, selected]);
  }
  return { ...data, partnerPairs: pairs };
}

export const periodKey = (s: Slot) => s.a + "/" + s.b;

export function partnerResults(data: Data, roster: Roster): PartnerResult[] {
  const pairs = (data.partnerPairs ?? []).filter((pair) =>
    pair.some((id) => roster.doctorIds.includes(id)),
  );
  if (!pairs.length) return [];
  const doctors = new Map(data.doctors.map((d) => [d.id, d]));
  const groups = new Map<string, Slot[]>();
  for (const s of roster.slots) {
    const key = periodKey(s);
    const group = groups.get(key) ?? [];
    group.push(s);
    groups.set(key, group);
  }
  const bookings = new Map<string, Slot[]>();
  for (const s of [...data.history.flatMap((r) => r.slots), ...roster.slots]) {
    if (!s.doctor) continue;
    const duties = bookings.get(s.doctor) ?? [];
    duties.push(s);
    bookings.set(s.doctor, duties);
  }
  return pairs.map((pair) => {
    const result: PartnerResult = { pair, periods: 0, together: 0, missed: [] };
    for (const group of groups.values()) {
      const duties = group.filter((s) => pair.includes(s.doctor));
      if (!duties.length) continue;
      result.periods++;
      if (
        pair.every((id) => duties.some((s) => s.doctor === id && !s.offSite))
      ) {
        result.together++;
        continue;
      }
      const slot = duties[0];
      const otherId = pair.find((id) => id !== slot.doctor)!;
      const other = doctors.get(otherId);
      let reason: string;
      if (!roster.doctorIds.includes(otherId))
        reason = "Partner outside the roster team.";
      else if (duties.some((s) => s.offSite)) reason = "A duty is off-site.";
      else if (group.filter((s) => !s.offSite).length < 2)
        reason = "Only one on-site position has these hours.";
      else {
        const restriction = conflict(
          other,
          slot,
          bookings.get(otherId) ?? [],
          roster.rest,
        );
        reason = restriction || "Partners were assigned separately.";
      }
      result.missed.push({
        date: slot.date,
        start: slot.start,
        end: slot.end,
        reason,
      });
    }
    return result;
  });
}
