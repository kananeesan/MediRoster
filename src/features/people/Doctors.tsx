import { useState, type FormEvent } from "react";
import { Plus, Search, Pencil, CalendarDays, Trash2, UserMinus, UserPlus } from "lucide-react";
import { useCompactLayout } from "../../components/compact";
import { dayMs, DAY } from "../../domain/dates";
import { useRoster } from "../../app/store";
import type { Doctor } from "../../domain/model";
import {
  Avatar,
  Dialog,
  Empty,
  Field,
  FormActions,
  Panel,
  Pill,
  Title,
} from "../../components/shared";
import { Button } from "../../components/ui/button";
import { partnerMap, setPartner } from "../../domain/partners";
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const fullDays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function datesAway(dates: string[]) {
  const sorted = [...dates].sort().map(dayMs);
  const ranges: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i];
    while (sorted[i + 1] === sorted[i] + DAY) i++;
    ranges.push(dateFormat.formatRange(start, sorted[i]));
  }
  return ranges.join(", ") || "None";
}
function DoctorForm({ doctor, close }: { doctor?: Doctor; close: () => void }) {
  const { data, change } = useRoster();
  const partners = partnerMap(data.partnerPairs);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const read = (k: string) => String(f.get(k) || "").trim();
    if (
      await change((d) => {
        const id = read("id"),
          name = read("name");
        if (!id || !name) throw Error("Enter a doctor ID and name.");
        if (
          !doctor &&
          d.doctors.some((p) => p.id.toLowerCase() === id.toLowerCase())
        )
          throw Error("This doctor ID is already used.");
        const next: Doctor = {
          ...(doctor ?? { unavailable: [], weekdaysOff: [] }),
          id,
          name,
          contact: read("contact"),
          specialty: read("specialty"),
          active: f.has("active"),
        };
        return setPartner(
          {
            ...d,
            doctors: doctor
              ? d.doctors.map((p) => (p.id === id ? next : p))
              : [...d.doctors, next],
          },
          id,
          read("partner"),
        );
      })
    )
      close();
  }
  return (
    <Dialog title={doctor ? "Edit doctor" : "Add doctor"} close={close}>
      <form onSubmit={save}>
        <Field label="Full name">
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={doctor?.name}
          />
        </Field>
        <div className="form-grid">
          <Field label="Doctor ID">
            <input
              name="id"
              required
              maxLength={40}
              defaultValue={doctor?.id}
              readOnly={!!doctor}
            />
          </Field>
          <Field label="Specialty">
            <input
              name="specialty"
              maxLength={80}
              defaultValue={doctor?.specialty}
            />
          </Field>
        </div>
        <Field label="Contact details">
          <input
            name="contact"
            maxLength={140}
            defaultValue={doctor?.contact}
            placeholder="Email or phone"
          />
        </Field>
        <Field label="Preferred shift partner">
          <select
            name="partner"
            defaultValue={partners.get(doctor?.id ?? "") ?? ""}
            aria-describedby="partner-hint"
          >
            <option value="">No preference</option>
            {data.doctors
              .filter((d) => d.id !== doctor?.id)
              .map((d) => {
                const taken =
                  partners.has(d.id) && partners.get(d.id) !== doctor?.id;
                return (
                  <option key={d.id} value={d.id} disabled={taken}>
                    {d.name} ({d.id}){taken ? " - already paired" : ""}
                  </option>
                );
              })}
          </select>
        </Field>
        <p id="partner-hint" className="hint">
          Links both doctors. The generator prefers matching on-site start and
          finish times when duty rotation allows.
        </p>
        <label className="check">
          <input
            type="checkbox"
            name="active"
            defaultChecked={doctor?.active ?? true}
          />
          Active for duty
        </label>
        <FormActions close={close} />
      </form>
    </Dialog>
  );
}
function AvailabilityForm({
  doctor,
  close,
}: {
  doctor: Doctor;
  close: () => void;
}) {
  const { change } = useRoster(),
    [off, setOff] = useState(doctor.unavailable),
    [date, setDate] = useState("");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const unavailable = [...new Set([...off, ...(date ? [date] : [])])].sort();
    if (
      await change((d) => ({
        ...d,
        doctors: d.doctors.map((p) =>
          p.id === doctor.id
            ? { ...p, unavailable, weekdaysOff: f.getAll("off").map(Number) }
            : p,
        ),
      }))
    )
      close();
  }
  return (
    <Dialog title={"Availability · " + doctor.name} close={close}>
      <form onSubmit={save}>
        <fieldset>
          <legend>Recurring days off</legend>
          <div className="checks">
            {days.map((day, i) => (
              <label className="check" key={day}>
                <input
                  type="checkbox"
                  name="off"
                  value={i}
                  defaultChecked={doctor.weekdaysOff.includes(i)}
                />
                {day}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Unavailable date">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!date}
          onClick={() => {
            setOff([...new Set([...off, date])].sort());
            setDate("");
          }}
        >
          Add date
        </Button>
        <div className="chips">
          {off.map((v) => (
            <button
              key={v}
              type="button"
              aria-label={"Remove " + v}
              onClick={() => setOff(off.filter((x) => x !== v))}
            >
              {v} ×
            </button>
          ))}
        </div>
        <FormActions close={close} />
      </form>
    </Dialog>
  );
}
export function Doctors({ availability = false }: { availability?: boolean }) {
  const compact = useCompactLayout();
  const { data, change } = useRoster(),
    [search, setSearch] = useState(""),
    [editing, setEditing] = useState<Doctor | "new" | null>(null),
    [available, setAvailable] = useState<Doctor | null>(null);
  const partners = partnerMap(data.partnerPairs);
  const names = new Map(data.doctors.map((d) => [d.id, d.name]));
  const list = data.doctors.filter((d) =>
    [d.name, d.id, d.specialty]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  function toggleActive(p: Doctor) {
    if (p.active && !confirm("Deactivate " + p.name + " for duty?")) return;
    void change((d) => ({
      ...d,
      doctors: d.doctors.map((x) =>
        x.id === p.id ? { ...x, active: !p.active } : x,
      ),
    }), p.active ? "Doctor deactivated" : "Doctor activated");
  }
  async function remove(p: Doctor) {
    if (confirm("Remove " + p.name + " from the directory?"))
      await change((d) => {
        if (
          d.history.some((r) => r.doctorIds.includes(p.id)) ||
          d.draft?.doctorIds.includes(p.id)
        )
          throw Error(
            "This doctor belongs to a roster. Deactivate the doctor to keep their records.",
          );
        return {
          ...setPartner(d, p.id, ""),
          doctors: d.doctors.filter((x) => x.id !== p.id),
        };
      }, "Doctor removed");
  }
  return (
    <>
      <Title
        title={availability ? "Doctor availability" : "Doctors"}
        description={
          availability
            ? "Manage recurring days off and individual dates away."
            : "Manage your clinical team and their duty status."
        }
        action={
          !availability && (
            <Button onClick={() => setEditing("new")}>
              <Plus size={16} />
              Add doctor
            </Button>
          )
        }
      />
      <Panel
        title={availability ? "Team availability" : "Doctor directory"}
        aside={<Pill>{data.doctors.length} doctors</Pill>}
      >
        <div className="filter">
          <Search size={16} />
          <input
            aria-label="Search doctors"
            placeholder={compact ? "Name, ID or specialty" : "Search by name, ID or specialty"}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {compact && list.length > 0 ? (
          <div className="record-list">
            {list.map((d) => (
              <article className="record-card" key={d.id} aria-label={d.name}>
                <header className="record-head">
                  <div className="person">
                    <Avatar name={d.name} />
                    <div><h3>{d.name}</h3><small>{d.id}</small></div>
                  </div>
                  <Pill tone={d.active ? "teal" : "slate"}>
                    {d.active ? "Active" : "Inactive"}
                  </Pill>
                </header>
                {availability ? (
                  <>
                    <dl className="record-fields">
                      <dt>Recurring days off</dt>
                      <dd>{d.weekdaysOff.map((i) => fullDays[i]).join(", ") || "None"}</dd>
                      <dt>Dates away</dt>
                      <dd>{datesAway(d.unavailable)}</dd>
                    </dl>
                    <Button variant="outline" className="availability-action"
                      onClick={() => setAvailable(d)}>
                      <CalendarDays size={16} /> Edit availability
                    </Button>
                  </>
                ) : (
                  <>
                    <dl className="record-fields">
                      <dt>Specialty</dt><dd>{d.specialty || "Not provided"}</dd>
                      <dt>Contact</dt><dd>{d.contact || "Not provided"}</dd>
                      {partners.has(d.id) && (
                        <><dt>Shift partner</dt><dd>{names.get(partners.get(d.id)!)}</dd></>
                      )}
                    </dl>
                    <div className="record-actions">
                      <Button variant="outline" onClick={() => setEditing(d)}>
                        <Pencil size={15} /> Edit
                      </Button>
                      <Button variant="outline" onClick={() => toggleActive(d)}>
                        {d.active ? <UserMinus size={15} /> : <UserPlus size={15} />}
                        {d.active ? "Deactivate" : "Activate"}
                      </Button>
                      <Button variant="outline" className="remove-action icon-action"
                        aria-label={"Remove " + d.name} title="Remove doctor"
                        onClick={() => remove(d)}>
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        ) : list.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>{availability ? "Recurring days off" : "Specialty"}</th>
                  <th>{availability ? "Dates away" : "Contact"}</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="person">
                        <Avatar name={d.name} />
                        <div>
                          <b>{d.name}</b>
                          <small>{d.id}</small>
                          {!availability && partners.has(d.id) && (
                            <small>
                              Shift partner · {names.get(partners.get(d.id)!)}
                            </small>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      {availability
                        ? d.weekdaysOff.map((i) => days[i]).join(", ") || "None"
                        : d.specialty || "—"}
                    </td>
                    <td>
                      {availability
                        ? d.unavailable.join(", ") || "None"
                        : d.contact || "—"}
                    </td>
                    <td>
                      <Pill tone={d.active ? "teal" : "slate"}>
                        {d.active ? "Active" : "Inactive"}
                      </Pill>
                    </td>
                    <td>
                      <div className="actions">
                        {availability ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setAvailable(d)}
                          >
                            <CalendarDays size={14} />
                            Set availability
                          </Button>
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditing(d)}
                            >
                              <Pencil size={13} />
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => remove(d)}
                            >
                              Remove
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No matching doctors"
            text="Add a doctor or change your search."
          />
        )}
      </Panel>
      {editing && (
        <DoctorForm
          doctor={editing === "new" ? undefined : editing}
          close={() => setEditing(null)}
        />
      )}
      {available && (
        <AvailabilityForm doctor={available} close={() => setAvailable(null)} />
      )}
    </>
  );
}
