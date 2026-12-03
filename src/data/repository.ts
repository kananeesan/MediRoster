import type {
  Data,
  Doctor,
  Roster,
  RosterRepository,
  Shift,
  Slot,
} from "../domain/model.ts";
import { initialData } from "./initial.ts";
import { validDate } from "../domain/dates.ts";

const key = "mediroster.phase1.v2";
const oldKey = "mediroster-v1";
function validate(data: Data) {
  const validTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const strings = (v: unknown) =>
    Array.isArray(v) && v.every((x) => typeof x === "string");
  const pair = (v: unknown) =>
    Array.isArray(v) && v.length === 2 && strings(v) && v[0] !== v[1];
  const optionalFlag = (v: unknown) =>
    v === undefined || typeof v === "boolean";
  const doctor = (d: Doctor) =>
    typeof d.id === "string" &&
    typeof d.name === "string" &&
    typeof d.active === "boolean" &&
    strings(d.unavailable) &&
    d.unavailable.every(validDate) &&
    Array.isArray(d.weekdaysOff) &&
    d.weekdaysOff.every((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  const shift = (s: Shift) =>
    s.id &&
    s.name &&
    validTime(s.start) &&
    validTime(s.end) &&
    s.start !== s.end &&
    Number.isInteger(s.count) &&
    s.count > 0 &&
    optionalFlag(s.offSite);
  const roster = (r: Roster) =>
    r.id &&
    validDate(r.start) &&
    validDate(r.end) &&
    strings(r.doctorIds) &&
    Number.isFinite(r.rest) &&
    r.names &&
    (r.partnerResults === undefined ||
      (Array.isArray(r.partnerResults) &&
        r.partnerResults.every(
          (result) =>
            pair(result.pair) &&
            Number.isInteger(result.periods) &&
            Number.isInteger(result.together) &&
            result.together >= 0 &&
            result.periods >= result.together &&
            Array.isArray(result.missed) &&
            result.missed.length === result.periods - result.together &&
            result.missed.every(
              (m) =>
                validDate(m.date) &&
                validTime(m.start) &&
                validTime(m.end) &&
                typeof m.reason === "string",
            ),
        ))) &&
    Array.isArray(r.slots) &&
    r.slots.every(
      (s) =>
        s.id &&
        validDate(s.date) &&
        typeof s.doctor === "string" &&
        validTime(s.start) &&
        validTime(s.end) &&
        Number.isFinite(s.a) &&
        Number.isFinite(s.b) &&
        s.b > s.a &&
        optionalFlag(s.offSite),
    );
  if (
    !Array.isArray(data.doctors) ||
    !data.doctors.every(doctor) ||
    (data.partnerPairs !== undefined &&
      (!Array.isArray(data.partnerPairs) ||
        !data.partnerPairs.every(pair) ||
        new Set(data.partnerPairs.flat()).size !==
          data.partnerPairs.length * 2 ||
        !data.partnerPairs
          .flat()
          .every((id) => data.doctors.some((d) => d.id === id)))) ||
    !Array.isArray(data.shifts) ||
    !data.shifts.every(shift) ||
    !Array.isArray(data.holidays) ||
    !data.holidays.every(
      (h) => validDate(h.date) && typeof h.name === "string",
    ) ||
    !Array.isArray(data.history) ||
    !data.history.every(roster) ||
    (data.draft !== null && !roster(data.draft)) ||
    !Number.isFinite(data.rest)
  )
    throw Error("Invalid saved roster data.");
  return data;
}
function migrate(source: Data): Data {
  const decorate = <T extends Shift | Slot>(s: T): T => ({
    ...s,
    night: s.end < s.start,
    tone: s.end < s.start ? "violet" : "teal",
  });
  const convert = (r: Roster): Roster => ({
    ...r,
    names: r.names ?? {},
    slots: r.slots.map(decorate),
  });
  return {
    ...source,
    doctors: source.doctors.map((d) => ({
      ...d,
      specialty: d.specialty ?? "",
      contact: d.contact ?? "",
      weekdaysOff: d.weekdaysOff ?? [],
    })),
    shifts: source.shifts.map(decorate),
    draft: source.draft ? convert(source.draft) : null,
    history: source.history.map(convert),
  };
}
export class LocalRosterRepository implements RosterRepository {
  private storage: Storage;
  constructor(storage: Storage) {
    this.storage = storage;
  }
  private exclusive<T>(work: () => T): Promise<T> {
    const locks =
      typeof window === "undefined" ? undefined : window.navigator.locks;
    return locks ? locks.request(key, work) : Promise.resolve().then(work);
  }
  load() {
    return this.exclusive(() => {
      const raw = this.storage.getItem(key);
      if (raw !== null) return validate(JSON.parse(raw));
      const legacy = this.storage.getItem(oldKey);
      const data =
        legacy !== null ? validate(migrate(JSON.parse(legacy))) : initialData();
      this.storage.setItem(key, JSON.stringify(data));
      return data;
    });
  }
  save(before: Data, after: Data) {
    return this.exclusive(() => {
      if (this.storage.getItem(key) !== JSON.stringify(before))
        throw Error(
          "This roster changed in another tab. Reload before editing.",
        );
      this.storage.setItem(key, JSON.stringify(validate(after)));
    });
  }
}
