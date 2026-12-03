import type { Roster } from "./model.ts";
export function csv(r: Roster) {
  function quote(v: string) {
    const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(v) ? "'" + v : v;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  return [
    [
      "Date",
      "Shift",
      "Start",
      "End",
      "End date",
      "Holiday",
      "Doctor ID",
      "Doctor",
    ],
    ...r.slots.map((s) => [
      s.date,
      s.name,
      s.start,
      s.end,
      new Date(s.b).toISOString().slice(0, 10),
      s.holiday,
      s.doctor,
      r.names[s.doctor] || "Open",
    ]),
  ]
    .map((row) => row.map(quote).join(","))
    .join("\r\n");
}
