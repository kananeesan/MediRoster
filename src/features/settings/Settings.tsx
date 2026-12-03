import { useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { DutyTime, useCompactLayout } from "../../components/compact";
import { Button } from "../../components/ui/button";
import {
  BadgeIcon,
  Dialog,
  Empty,
  Field,
  FormActions,
  Panel,
  Title,
} from "../../components/shared";
import { useRoster } from "../../app/store";
import type { Shift, Holiday, Tone } from "../../domain/model";
import { label } from "../../domain/dates";
export function Shifts() {
  const compact = useCompactLayout();
  const { data, change } = useRoster(),
    [edit, setEdit] = useState<Shift | "new" | null>(null);
  const s = edit && edit !== "new" ? edit : undefined;
  function remove(shift: Shift) {
    if (confirm("Remove this shift template from future rosters?"))
      void change((d) => ({
        ...d,
        shifts: d.shifts.filter((x) => x.id !== shift.id),
      }));
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      read = (k: string) => String(f.get(k) ?? "").trim();
    const next: Shift = {
      id: s?.id ?? crypto.randomUUID(),
      name: read("name"),
      start: read("start"),
      end: read("end"),
      count: Number(read("count")),
      tone: read("tone") as Tone,
      night: f.has("night"),
      offSite: f.has("offSite"),
    };
    if (
      await change((d) => {
        if (!next.name || next.start === next.end)
          throw Error("Enter a shift name and different start and end times.");
        return {
          ...d,
          shifts: s
            ? d.shifts.map((x) => (x.id === s.id ? next : x))
            : [...d.shifts, next],
        };
      })
    )
      setEdit(null);
  }
  return (
    <>
      <Title
        title="Shift templates"
        description="Set duty times, staffing levels and rest between assignments."
        action={
          <Button onClick={() => setEdit("new")}>
            <Plus size={16} />
            Add shift
          </Button>
        }
      />
      <Panel title="Configured shifts">
        {compact && data.shifts.length > 0 ? (
          <div className="record-list">
            {data.shifts.map((shift) => (
              <article key={shift.id} className="record-card" aria-label={shift.name}>
                <header className="record-head">
                  <div className="person">
                    <BadgeIcon tone={shift.tone} night={shift.night} />
                    <h3>{shift.name}</h3>
                  </div>
                  <DutyTime start={shift.start} end={shift.end} />
                </header>
                <p className="staffing">
                  {shift.count} doctor{shift.count === 1 ? "" : "s"} required
                  {shift.offSite && " · Off-site"}
                </p>
                <div className="record-actions">
                  <Button variant="outline" onClick={() => setEdit(shift)}>
                    <Pencil size={15} /> Edit
                  </Button>
                  <Button variant="outline" className="remove-action" onClick={() => remove(shift)}>
                    <Trash2 size={15} /> Delete
                  </Button>
                </div>
              </article>
            ))}
          </div>
        ) : data.shifts.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Shift</th>
                  <th>Time</th>
                  <th>Required doctors</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.shifts.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div className="person">
                        <BadgeIcon tone={s.tone} night={s.night} />
                        <div>
                          <b>{s.name}</b>
                          {s.offSite && <small>Off-site</small>}
                        </div>
                      </div>
                    </td>
                    <td>
                      {s.start} – {s.end}
                      {s.end < s.start ? " (+1 day)" : ""}
                    </td>
                    <td>{s.count}</td>
                    <td>
                      <div className="actions">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEdit(s)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => remove(s)}
                        >
                          Remove
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No shifts configured"
            text="Add a shift template to generate a roster."
          />
        )}
      </Panel>
      <Panel title="Default minimum rest">
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            const rest = Number(new FormData(e.currentTarget).get("rest"));
            void change((d) => ({ ...d, rest }), "Default rest updated");
          }}
        >
          <Field label="Hours between duties">
            <input
              type="number"
              name="rest"
              min="0"
              max="168"
              step=".5"
              defaultValue={data.rest}
              required
            />
          </Field>
          <Button variant="outline">Save default</Button>
        </form>
      </Panel>
      {edit && (
        <Dialog
          title={s ? "Edit shift" : "Add shift"}
          close={() => setEdit(null)}
        >
          <form onSubmit={save}>
            <Field label="Shift name">
              <input
                name="name"
                required
                maxLength={80}
                defaultValue={s?.name}
              />
            </Field>
            <div className="form-grid">
              <Field label="Start time">
                <input
                  name="start"
                  type="time"
                  defaultValue={s?.start ?? "07:00"}
                  required
                />
              </Field>
              <Field label="End time">
                <input
                  name="end"
                  type="time"
                  defaultValue={s?.end ?? "15:00"}
                  required
                />
              </Field>
              <Field label="Doctors required">
                <input
                  type="number"
                  min="1"
                  max="20"
                  name="count"
                  defaultValue={s?.count ?? 1}
                  required
                />
              </Field>
              <Field label="Colour">
                <select name="tone" defaultValue={s?.tone ?? "teal"}>
                  {["teal", "amber", "blue", "violet"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
            </div>
            <label className="check">
              <input type="checkbox" name="night" defaultChecked={s?.night} />
              Count as night duty
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="offSite"
                defaultChecked={s?.offSite ?? false}
              />
              Off-site duty (no shared commute)
            </label>
            <p className="hint">
              An earlier end time continues into the following day.
            </p>
            <FormActions close={() => setEdit(null)} />
          </form>
        </Dialog>
      )}
    </>
  );
}
export function Holidays() {
  const { data, change } = useRoster(),
    [edit, setEdit] = useState<Holiday | "new" | null>(null),
    h = edit && edit !== "new" ? edit : undefined;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      date = String(f.get("date")),
      name = String(f.get("name")).trim();
    if (
      await change((d) => {
        if (!name) throw Error("Enter a holiday name.");
        if (d.holidays.some((x) => x.date === date && x.date !== h?.date))
          throw Error("A holiday already exists on this date.");
        return {
          ...d,
          holidays: [
            ...d.holidays.filter((x) => x.date !== h?.date),
            { date, name },
          ].sort((a, b) => a.date.localeCompare(b.date)),
        };
      })
    )
      setEdit(null);
  }
  return (
    <>
      <Title
        title="Public holidays"
        description="Mark dates for holiday duty rotation when generating a roster."
        action={
          <Button onClick={() => setEdit("new")}>
            <Plus size={16} />
            Add holiday
          </Button>
        }
      />
      <Panel title="Holiday calendar">
        {data.holidays.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Holiday</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.holidays.map((h) => (
                  <tr key={h.date}>
                    <td>{label(h.date, { dateStyle: "full" })}</td>
                    <td>
                      <b>{h.name}</b>
                    </td>
                    <td>
                      <div className="actions">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEdit(h)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            if (
                              confirm(
                                "Remove " +
                                  h.name +
                                  " from the holiday calendar?",
                              )
                            )
                              void change((d) => ({
                                ...d,
                                holidays: d.holidays.filter(
                                  (x) => x.date !== h.date,
                                ),
                              }));
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No holidays added"
            text="Add a date and name to include it in the next roster’s holiday rotation."
          />
        )}
      </Panel>
      {edit && (
        <Dialog
          title={h ? "Edit public holiday" : "Add public holiday"}
          close={() => setEdit(null)}
        >
          <form onSubmit={save}>
            <Field label="Holiday name">
              <input
                name="name"
                defaultValue={h?.name}
                required
                maxLength={100}
              />
            </Field>
            <Field label="Date">
              <input type="date" name="date" defaultValue={h?.date} required />
            </Field>
            <FormActions close={() => setEdit(null)} />
          </form>
        </Dialog>
      )}
    </>
  );
}
