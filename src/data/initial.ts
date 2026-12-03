import type { Data, Doctor, Tone } from "../domain/model.ts";
import { shiftDate, today, weekday } from "../domain/dates.ts";
import { finalize, generate } from "../domain/scheduling.ts";

export function initialData(): Data {
  const clinicians = [
    ["Anjali Perera", "General medicine"],
    ["Arun Rajan", "Emergency medicine"],
    ["Dinesh Fernando", "General surgery"],
    ["Ishara Silva", "Internal medicine"],
    ["Kavitha Kumar", "Paediatrics"],
    ["Maya Joseph", "Emergency medicine"],
    ["Naveen Dias", "General medicine"],
    ["Shalini Ravi", "Internal medicine"],
  ];
  const doctors: Doctor[] = clinicians.map(([n, specialty], i) => ({
    id: "DR-00" + (i + 1),
    name: "Dr. " + n,
    specialty,
    active: true,
    contact: "",
    unavailable: [],
    weekdaysOff: [],
  }));
  const monday = shiftDate(today(), -((weekday(today()) + 6) % 7));
  const data: Data = {
    doctors,
    rest: 12,
    holidays: [],
    draft: null,
    history: [],
    shifts: [
      {
        id: "morning",
        name: "Morning",
        start: "07:00",
        end: "15:00",
        count: 1,
        tone: "amber" as Tone,
        night: false,
      },
      {
        id: "evening",
        name: "Evening",
        start: "15:00",
        end: "23:00",
        count: 1,
        tone: "teal" as Tone,
        night: false,
      },
      {
        id: "night",
        name: "Night",
        start: "23:00",
        end: "07:00",
        count: 1,
        tone: "violet" as Tone,
        night: true,
      },
    ],
  };
  const plan = { doctorIds: doctors.map((d) => d.id), rest: 12 };
  data.draft = generate(data, {
    ...plan,
    start: shiftDate(monday, -7),
    end: shiftDate(monday, -1),
  });
  const current = finalize(data);
  return {
    ...current,
    sample: true,
    draft: generate(current, {
      ...plan,
      start: monday,
      end: shiftDate(monday, 6),
    }),
  };
}
