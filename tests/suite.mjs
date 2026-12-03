import assert from "node:assert/strict";
import {
  generate,
  finalize,
  clearDraft,
  deleteFinalizedRoster,
  adjust,
  conflict,
  totals,
} from "../src/domain/scheduling.ts";
import {
  partnerMap,
  setPartner,
  partnerResults,
} from "../src/domain/partners.ts";
import { interval, dates } from "../src/domain/dates.ts";
import { csv } from "../src/domain/export.ts";
import { LocalRosterRepository } from "../src/data/repository.ts";

const start = "2026-12-01";
const plan = {
  start,
  end: "2026-12-08",
  doctorIds: ["a", "b", "c", "d"],
  rest: 12,
};
const day = {
  id: "day",
  name: "Day",
  start: "08:00",
  end: "20:00",
  tone: "teal",
  night: false,
  count: 1,
};
const night = {
  ...day,
  id: "night",
  name: "Night",
  start: "20:00",
  end: "08:00",
  night: true,
};
function fixture() {
  return {
    doctors: plan.doctorIds.map((id) => ({
      id,
      name: "Dr. " + id,
      specialty: "",
      contact: "",
      active: true,
      weekdaysOff: [],
      unavailable: [],
    })),
    shifts: [day, night],
    holidays: [],
    history: [],
    draft: null,
    rest: 12,
  };
}
function storage() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
}
export function verifyScheduling(test) {
  test("pairing is reciprocal, can be changed or removed from either profile and cannot take another pair's partner", () => {
    const d = setPartner(fixture(), "a", "b");
    assert.equal(partnerMap(d.partnerPairs).get("b"), "a");
    assert.throws(() => setPartner(d, "c", "b"), /already/);
    assert.throws(() => setPartner(d, "a", "a"), /another/);
    assert.throws(() => setPartner(d, "a", "missing"), /another/);
    assert.deepEqual(setPartner(d, "b", "c").partnerPairs, [["b", "c"]]);
    assert.deepEqual(setPartner(d, "b", "").partnerPairs, []);
  });
  test("two distinct eligible partners get the same overnight hours, including across templates", () => {
    const d = setPartner(fixture(), "c", "d");
    d.shifts = [night, { ...night, id: "call", name: "First on-call" }];
    d.draft = generate(d, { ...plan, end: start });
    assert.deepEqual(
      d.draft.slots.map((s) => s.doctor),
      ["c", "d"],
    );
    const [result] = partnerResults(d, d.draft);
    assert.equal(result.periods, 1);
    assert.equal(result.together, 1);
    const saved = finalize(d);
    assert.deepEqual(setPartner(saved, "d", "").history[0].partnerResults, [
      result,
    ]);
    const changed = adjust(d, { [d.draft.slots[1].id]: "b" });
    assert.equal(partnerResults(changed, changed.draft)[0].together, 0);
  });
  test("partners on off-site duties or different finish times do not share a commute", () => {
    const d = setPartner(fixture(), "a", "b");
    for (const shift of [
      { ...day, offSite: true },
      { ...day, end: "21:00" },
    ]) {
      d.shifts = [day, shift];
      const r = generate(d, { ...plan, end: start, doctorIds: ["a", "b"] });
      const [result] = partnerResults(d, r);
      assert.equal(result.together, 0);
      assert.equal(result.periods, shift.offSite ? 1 : 2);
      assert.ok(result.missed.every((m) => m.reason));
    }
  });
  test("a partner on leave or outside the selected team cannot take a position", () => {
    const d = setPartner(fixture(), "a", "d");
    d.shifts = [{ ...day, count: 2 }];
    d.doctors[3].unavailable = [start];
    for (const ids of [plan.doctorIds, ["a", "b"]]) {
      const r = generate(d, { ...plan, doctorIds: ids, end: start });
      assert.deepEqual(
        r.slots.map((s) => s.doctor),
        ["a", "b"],
      );
      assert.match(
        partnerResults(d, r)[0].missed[0].reason,
        /unavailable|outside/,
      );
    }
  });
  test("a shared commute cannot outrank finalized holiday rotation", () => {
    const d = setPartner(fixture(), "a", "b");
    d.shifts = [day];
    const last = "2026-11-01";
    d.holidays = [
      { date: last, name: "Previous" },
      { date: start, name: "Current" },
    ];
    d.draft = generate(d, {
      ...plan,
      start: last,
      end: last,
      doctorIds: ["b"],
    });
    const saved = finalize(d);
    saved.shifts = [{ ...day, count: 2 }];
    const r = generate(saved, { ...plan, end: start });
    assert.deepEqual(
      r.slots.map((s) => s.doctor),
      ["a", "c"],
    );
  });
  test("coverage and minimum rest take priority over a pair on the first day", () => {
    const d = setPartner(fixture(), "c", "d");
    const next = "2026-12-02";
    d.shifts = [{ ...day, count: 2 }];
    d.doctors[0].unavailable = [next];
    d.doctors[1].unavailable = [next];
    const r = generate(d, { ...plan, end: next, rest: 13 });
    assert.deepEqual(
      r.slots.map((s) => s.doctor),
      ["a", "b", "c", "d"],
    );
    for (const s of r.slots)
      assert.equal(
        conflict(
          d.doctors.find((doc) => doc.id === s.doctor),
          s,
          r.slots,
          r.rest,
        ),
        "",
      );
  });
  test("existing workspaces load without preferences and pair changes persist after reload", async () => {
    const memory = storage(),
      initial = fixture();
    memory.setItem("mediroster.phase1.v2", JSON.stringify(initial));
    const repo = new LocalRosterRepository(memory);
    assert.deepEqual(await repo.load(), initial);
    const paired = setPartner(initial, "a", "b");
    await repo.save(initial, paired);
    assert.deepEqual(await repo.load(), paired);
    await assert.rejects(
      repo.save(paired, {
        ...paired,
        partnerPairs: [
          ["a", "b"],
          ["b", "c"],
        ],
      }),
      /Invalid/,
    );
    assert.deepEqual(await repo.load(), paired);
  });
  test("deleting a finalized roster removes only the selected period and releases its dates", () => {
    const initial = fixture();
    initial.draft = generate(initial, {
      ...plan,
      start: "2026-11-01",
      end: "2026-11-03",
    });
    const first = finalize(initial);
    first.draft = generate(first, {
      ...plan,
      start: "2026-11-09",
      end: "2026-11-15",
    });
    const data = finalize(first);
    data.draft = generate(data, plan);
    const [selected, other] = data.history;
    const result = deleteFinalizedRoster(data, selected.id);
    assert.deepEqual(result, { ...data, history: [other] });
    assert.equal(data.history.length, 2);
    assert.doesNotThrow(() =>
      generate(result, { ...plan, start: selected.start, end: selected.end }),
    );
    assert.throws(
      () => deleteFinalizedRoster(result, selected.id),
      /no longer/,
    );
    assert.throws(
      () => deleteFinalizedRoster(result, data.draft.id),
      /no longer/,
    );
  });
  test("clears just the selected draft and leaves finalized duties and settings intact", () => {
    const d = fixture();
    d.draft = generate(d, { ...plan, start: "2026-11-01", end: "2026-11-03" });
    const current = finalize(d);
    current.draft = generate(current, plan);
    const snapshot = structuredClone(current);
    assert.deepEqual(clearDraft(current, current.draft.id), {
      ...snapshot,
      draft: null,
    });
    assert.deepEqual(current, snapshot);
  });
  test("a stale clearance cannot remove a newer draft or a finalized roster", () => {
    const d = fixture();
    d.draft = generate(d, plan);
    assert.throws(() => clearDraft(d, "different-roster"), /changed/);
    const saved = finalize(d);
    assert.throws(() => clearDraft(saved, d.draft.id), /changed/);
  });

  test("assigns four duties each over 16 eligible positions", () => {
    const d = fixture(),
      r = generate(d, plan);
    assert.equal(r.slots.length, 16);
    for (const doc of d.doctors) {
      assert.equal(totals(r.slots).get(doc.id).count, 4);
      for (const s of r.slots.filter((s) => s.doctor === doc.id))
        assert.equal(conflict(doc, s, r.slots, 12), "");
    }
  });
  test("checks next-day unavailability and recurring leave on overnight shifts", () => {
    const d = fixture(),
      s = generate(d, plan).slots[1];
    assert.match(
      conflict({ ...d.doctors[0], unavailable: ["2026-12-02"] }, s, [], 0),
      /unavailable/,
    );
    assert.match(
      conflict({ ...d.doctors[0], weekdaysOff: [3] }, s, [], 0),
      /unavailable/,
    );
  });
  test("end at midnight leaves the next calendar date free", () => {
    const d = fixture(),
      s = {
        ...generate(d, plan).slots[0],
        ...interval(start, "16:00", "00:00"),
      };
    assert.equal(
      conflict({ ...d.doctors[0], unavailable: ["2026-12-02"] }, s, [], 0),
      "",
    );
  });
  test("twelve hours rest is accepted but one minute less fails", () => {
    const d = fixture(),
      s = generate(d, plan).slots[0],
      doc = d.doctors.find((p) => p.id === s.doctor);
    const next = {
      ...s,
      id: "next",
      date: "2026-12-02",
      ...interval("2026-12-02", "08:00", "12:00"),
    };
    assert.equal(conflict(doc, next, [s], 12), "");
    assert.match(
      conflict(doc, { ...next, a: next.a - 60000 }, [s], 12),
      /rest/,
    );
  });
  test("understaffing leaves open slots and blocks finalization", () => {
    const d = fixture();
    d.draft = generate(d, { ...plan, doctorIds: ["a"] });
    assert.ok(d.draft.slots.some((s) => !s.doctor));
    assert.throws(() => finalize(d), /Open position/);
  });
  test("prevents simultaneous assignments even at zero rest", () => {
    const d = fixture();
    d.shifts = [{ ...day, count: 3 }];
    d.draft = generate(d, { ...plan, end: start, rest: 0 });
    const [a, b] = d.draft.slots;
    assert.equal(new Set(d.draft.slots.map((s) => s.doctor)).size, 3);
    assert.throws(() => adjust(d, { [a.id]: b.doctor }), /overlap/);
  });
  test("prioritizes doctors with fewer finalized shifts", () => {
    const d = fixture();
    d.shifts = [day];
    d.draft = generate(d, {
      ...plan,
      start: "2026-11-01",
      end: "2026-11-01",
      doctorIds: ["a"],
    });
    assert.notEqual(
      generate(finalize(d), { ...plan, end: start }).slots[0].doctor,
      "a",
    );
  });
  test("holiday rotation takes priority over ordinary duty counts", () => {
    const d = fixture();
    d.shifts = [day];
    d.holidays = [
      { date: "2026-11-01", name: "First holiday" },
      { date: start, name: "Second holiday" },
    ];
    d.draft = generate(d, {
      ...plan,
      start: "2026-11-01",
      end: "2026-11-01",
      doctorIds: ["a"],
    });
    const past = finalize(d);
    past.draft = generate(past, {
      ...plan,
      start: "2026-11-03",
      end: "2026-11-05",
      doctorIds: ["b"],
    });
    assert.equal(
      generate(finalize(past), { ...plan, end: start, doctorIds: ["a", "b"] })
        .slots[0].doctor,
      "b",
    );
  });
  test("checks rest against an already finalized future date", () => {
    const d = fixture();
    d.shifts = [day];
    d.draft = generate(d, {
      ...plan,
      start: "2026-12-02",
      end: "2026-12-02",
      doctorIds: ["a"],
    });
    const f = finalize(d);
    f.shifts = [{ ...night, end: "07:00" }];
    assert.equal(
      generate(f, { ...plan, end: start, doctorIds: ["a"] }).slots[0].doctor,
      "",
    );
  });
  test("prevents overlapping roster periods", () => {
    const d = fixture();
    d.draft = generate(d, plan);
    assert.throws(() => generate(finalize(d), plan), /overlaps/);
  });
  test("swaps two assignments atomically", () => {
    const d = fixture();
    d.shifts = [{ ...day, count: 2 }];
    d.draft = generate(d, { ...plan, end: start });
    const [a, b] = d.draft.slots;
    const changed = adjust(d, { [a.id]: b.doctor, [b.id]: a.doctor });
    assert.equal(changed.draft.slots[0].doctor, b.doctor);
    assert.notEqual(a.doctor, b.doctor);
  });
  test("rechecks availability at finalization", () => {
    const d = fixture();
    d.draft = generate(d, plan);
    d.doctors.find((doc) => doc.id === d.draft.slots[0].doctor).unavailable = [
      start,
    ];
    assert.throws(() => finalize(d), /unavailable/);
  });
  test("CSV preserves names, escapes formulas and includes overnight end date", () => {
    const d = fixture();
    d.doctors[0].name = '=Demo, "A"';
    d.draft = generate(d, plan);
    const f = finalize(d);
    assert.equal(f.draft, null);
    assert.equal(f.history[0].names.a, '=Demo, "A"');
    assert.match(csv(f.history[0]), /"'=Demo, ""A"""/);
    assert.match(csv(f.history[0]), /"08:00","2026-12-02"/);
  });
  test("rejects impossible, reversed and oversized date ranges", () => {
    for (const [a, b] of [
      ["2026-02-30", start],
      [start, "2026-01-01"],
      [start, "2028-01-01"],
    ])
      assert.throws(() => dates(a, b));
  });
  test("counts hours, weekend, holiday and night duties separately", () => {
    const d = fixture();
    d.shifts = [{ ...night, start: "22:00", end: "06:00" }];
    d.holidays = [{ date: "2026-12-05", name: "Holiday" }];
    const r = generate(d, {
      ...plan,
      start: "2026-12-05",
      end: "2026-12-05",
      doctorIds: ["a"],
    });
    assert.deepEqual(totals(r.slots).get("a"), {
      count: 1,
      hours: 8,
      night: 1,
      holiday: 1,
      weekend: 1,
    });
  });
  test("saves changes and rejects stale writes", async () => {
    const repo = new LocalRosterRepository(storage()),
      a = await repo.load(),
      b = await repo.load();
    await repo.save(a, { ...a, rest: 10 });
    await assert.rejects(repo.save(b, { ...b, rest: 8 }), /another tab/);
    assert.equal((await repo.load()).rest, 10);
  });
  test("preserves malformed saved records for recovery", async () => {
    const s = storage();
    s.setItem("mediroster.phase1.v2", "broken");
    await assert.rejects(new LocalRosterRepository(s).load());
    assert.equal(s.getItem("mediroster.phase1.v2"), "broken");
  });
  test("migrates the prototype storage without modifying its original data", async () => {
    const s = storage(),
      d = fixture();
    delete d.doctors[0].weekdaysOff;
    const raw = JSON.stringify(d);
    s.setItem("mediroster-v1", raw);
    assert.deepEqual(
      (await new LocalRosterRepository(s).load()).doctors[0].weekdaysOff,
      [],
    );
    assert.equal(s.getItem("mediroster-v1"), raw);
  });
}
