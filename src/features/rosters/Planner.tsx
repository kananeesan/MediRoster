import { DutyTime, useCompactLayout } from "../../components/compact";
import { PartnerSummary } from "./PartnerSummary";
import { ClearRosterButton } from "./ClearRosterButton";
import { useState, type FormEvent } from "react";
import { useLocation, Link } from "react-router-dom";
import {
  Plus,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  UsersRound,
  Clock3,
  Table2,
  List,
  ChevronDown,
  LockKeyhole,
  ArrowLeftRight,
  Printer,
  Download,
} from "lucide-react";
import { useRoster } from "../../app/store";
import { Button } from "../../components/ui/button";
import {
  Dialog,
  Empty,
  Field,
  FormActions,
  Panel,
  Pill,
  Title,
} from "../../components/shared";
import { dates, label, shiftDate, today } from "../../domain/dates";
import {
  adjust,
  allFinal,
  finalize,
  generate,
  issue,
} from "../../domain/scheduling";
import type { Roster, Slot } from "../../domain/model";
import { csv } from "../../domain/export";
function Generator({ close }: { close: () => void }) {
  const { data, change } = useRoster();
  const last = [...data.history].sort((a, b) => b.end.localeCompare(a.end))[0];
  const first =
    data.draft?.start ??
    (last && last.end >= today() ? shiftDate(last.end, 1) : today());
  const [start, setStart] = useState(first),
    [end, setEnd] = useState(shiftDate(first, 6)),
    [period, setPeriod] = useState("week");
  const [ids, setIds] = useState(
    data.doctors.filter((d) => d.active).map((d) => d.id),
  );
  function updateRange(date: string, mode: string) {
    setStart(date);
    setPeriod(mode);
    if (!date) return;
    if (mode === "week") setEnd(shiftDate(date, 6));
    if (mode === "month") {
      const next = new Date(date + "T00:00:00Z");
      const orig = next.getUTCDate();
      next.setUTCDate(1);
      next.setUTCMonth(next.getUTCMonth() + 1);
      const max = new Date(
        Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0),
      ).getUTCDate();
      next.setUTCDate(Math.min(orig, max));
      setEnd(shiftDate(next.toISOString().slice(0, 10), -1));
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const rest = Number(new FormData(e.currentTarget).get("rest"));
    if (
      data.draft &&
      !confirm("Replace your current draft and its manual assignments?")
    )
      return;
    if (
      await change(
        (d) => ({
          ...d,
          draft: generate(d, { start, end, rest, doctorIds: ids }),
        }),
        "Draft roster generated",
      )
    )
      close();
  }
  return (
    <Dialog title="Generate duty roster" close={close}>
      <form onSubmit={submit}>
        <Field label="Roster period">
          <select
            value={period}
            onChange={(e) => updateRange(start, e.target.value)}
          >
            <option value="week">Weekly · 7 days</option>
            <option value="month">Monthly</option>
            <option value="custom">Custom dates</option>
          </select>
        </Field>
        <div className="form-grid">
          <Field label="Start date">
            <input
              type="date"
              required
              value={start}
              onChange={(e) => updateRange(e.target.value, period)}
            />
          </Field>
          <Field label="End date">
            <input
              type="date"
              required
              min={start}
              value={end}
              onChange={(e) => {
                setEnd(e.target.value);
                setPeriod("custom");
              }}
            />
          </Field>
        </div>
        <Field label="Minimum rest (hours)">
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
        <fieldset>
          <legend>Participating doctors</legend>
          <div className="checks">
            {data.doctors
              .filter((d) => d.active)
              .map((d) => (
                <label className="check" key={d.id}>
                  <input
                    type="checkbox"
                    checked={ids.includes(d.id)}
                    onChange={(e) =>
                      setIds(
                        e.target.checked
                          ? [...ids, d.id]
                          : ids.filter((id) => id !== d.id),
                      )
                    }
                  />
                  {d.name}
                </label>
              ))}
          </div>
        </fieldset>
        <p className="hint">
          Uses current shift templates and holidays. Unavailable positions stay
          open for review.
        </p>
        <FormActions close={close} label="Generate draft" />
      </form>
    </Dialog>
  );
}
function Swap({ r, close }: { r: Roster; close: () => void }) {
  const { change } = useRoster(),
    [first, setFirst] = useState(""),
    [second, setSecond] = useState("");
  const { data } = useRoster();
  const options = r.slots.map((s) => (
    <option key={s.id} value={s.id}>
      {s.date} · {s.name} {s.start} ·{" "}
      {data.doctors.find((d) => d.id === s.doctor)?.name ?? "Open"}
    </option>
  ));
  return (
    <Dialog title="Swap assignments" close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await change((d) => {
              const a = d.draft?.slots.find((s) => s.id === first),
                b = d.draft?.slots.find((s) => s.id === second);
              if (!a || !b || a.id === b.id)
                throw Error("Select two different positions.");
              return adjust(d, { [a.id]: b.doctor, [b.id]: a.doctor });
            }, "Assignments swapped")
          )
            close();
        }}
      >
        <Field label="First assignment">
          <select
            required
            value={first}
            onChange={(e) => setFirst(e.target.value)}
          >
            <option value="">Select position</option>
            {options}
          </select>
        </Field>
        <Field label="Second assignment">
          <select
            required
            value={second}
            onChange={(e) => setSecond(e.target.value)}
          >
            <option value="">Select position</option>
            {options}
          </select>
        </Field>
        <FormActions close={close} label="Swap assignments" />
      </form>
    </Dialog>
  );
}
function rosterCsv(r: Roster) {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv(r)], { type: "text/csv;charset=utf-8;" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "MediRoster-" + r.start + "-" + r.end + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function RosterView({
  r,
  editable = false,
}: {
  r: Roster;
  editable?: boolean;
}) {
  const { data, change } = useRoster(),
    [view, setView] = useState("table"),
    [week, setWeek] = useState(0),
    [swapping, setSwapping] = useState(false);
  const range = dates(r.start, r.end),
    pages = Math.ceil(range.length / 7),
    index = Math.min(week, pages - 1),
    visible = range.slice(index * 7, index * 7 + 7);
  const all = [...allFinal(data), ...r.slots],
    issues = editable ? r.slots.filter((s) => issue(data, r, s, all)) : [],
    byId = new Map(data.doctors.map((d) => [d.id, d.name]));
  const name = (s: Slot) =>
    r.names[s.doctor] || byId.get(s.doctor) || "Open position";
  const assigned = r.slots.filter((slot) => slot.doctor).length;
  const editableTeam = data.doctors.filter(
    (d) => d.active && r.doctorIds.includes(d.id),
  );
  const compact = useCompactLayout();
  function assignment(s: Slot) {
    return (
      <select
        aria-label={"Assign " + s.date + " " + s.name}
        value={s.doctor}
        onChange={(e) => {
          const value = e.target.value;
          void change(
            (d) => adjust(d, { [s.id]: value }),
            "Assignment updated",
          );
        }}
      >
        <option value="">Open position</option>
        {s.doctor && !editableTeam.some((d) => d.id === s.doctor) && (
          <option value={s.doctor}>{name(s)}</option>
        )}
        {editableTeam.map((d) => {
          const reason = issue(data, r, { ...s, doctor: d.id }, all);
          return (
            <option key={d.id} value={d.id} disabled={!!reason}>
              {d.name}
              {reason ? " · " + reason : ""}
            </option>
          );
        })}
      </select>
    );
  }
  function dayCard(date: string) {
    const slots = r.slots.filter((s) => s.date === date);
    const holiday = slots[0]?.holiday;
    return (
      <article key={date} className="record-card roster-day">
        <header>
          <h3>{label(date, { weekday: "short", day: "numeric", month: "short" })}</h3>
          {holiday && <small className="holiday">{holiday}</small>}
        </header>
        {slots.map((s) => {
          const problem = editable ? issue(data, r, s, all) : "";
          return (
            <div key={s.id} className="roster-position" data-alert={!!problem}>
              <div className="record-head">
                <Pill tone={s.tone}>{s.name}</Pill>
                <DutyTime start={s.start} end={s.end} />
              </div>
              {editable ? (
                <div className="assignment-picker">
                  {/* Let the selected name wrap while retaining the native picker. */}
                  <span aria-hidden="true">{byId.get(s.doctor) || name(s)}</span>
                  <ChevronDown size={18} aria-hidden="true" />
                  {assignment(s)}
                </div>
              ) : (
                <b>{name(s)}</b>
              )}
              {problem && <small className="holiday">{problem}</small>}
            </div>
          );
        })}
      </article>
    );
  }
  function row(s: Slot, print: boolean) {
    const problem = editable && !print ? issue(data, r, s, all) : "";
    return (
      <tr key={s.id} className={problem ? "position-alert" : undefined}>
        <td>
          {label(s.date, { weekday: "short", month: "short", day: "numeric" })}
          {s.holiday && <small className="holiday">{s.holiday}</small>}
        </td>
        <td>
          <Pill tone={s.tone}>{s.name}</Pill>
        </td>
        <td>
          {s.start} – {s.end}
          {s.b > 0 && s.end < s.start ? " (+1)" : ""}
        </td>
        <td>
          {editable && !print ? (
            <>
              {assignment(s)}
              {problem && <small className="holiday">{problem}</small>}
            </>
          ) : (
            name(s)
          )}
        </td>
      </tr>
    );
  }
  const head = (
    <thead>
      <tr>
        <th>Date</th>
        <th>Shift</th>
        <th>Time</th>
        <th>Assigned doctor</th>
      </tr>
    </thead>
  );
  return (
    <section className="panel roster-detail">
      <header className="panel-head">
        <div>
          <Pill tone={editable ? "amber" : "teal"}>
            {editable ? "Draft" : "Finalized"}
          </Pill>
          <h2 className="period-title">
            {label(r.start)} –{" "}
            {label(r.end, { month: "short", day: "numeric", year: "numeric" })}
          </h2>
        </div>
        <div className="actions no-print">
          {editable ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSwapping(true)}
            >
              <ArrowLeftRight size={15} />
              Swap duties
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={() => rosterCsv(r)}>
                <Download size={15} />
                CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer size={15} />
                Print
              </Button>
              <ClearRosterButton roster={r} finalized />
            </>
          )}
        </div>
      </header>
      <div className="roster-stats">
        <span className="stat-assigned">
          <CheckCircle2 size={16} />
          <b>{assigned}</b> assigned
        </span>
        <span
          className={assigned < r.slots.length ? "stat-open" : "stat-neutral"}
        >
          <CircleAlert size={16} />
          <b>{r.slots.length - assigned}</b> open
        </span>
        <span className="stat-team">
          <UsersRound size={16} />
          <b>{r.doctorIds.length}</b> doctors
        </span>
        <span className="stat-rest">
          <Clock3 size={16} />
          <b>{r.rest}h</b> min. rest
        </span>
      </div>
      <PartnerSummary roster={r} draft={editable} />
      {issues.length > 0 && (
        <div className="warning no-print">
          {issues.length} position{issues.length === 1 ? " needs" : "s need"}{" "}
          attention before finalizing.
        </div>
      )}
      <div className="roster-controls no-print">
        <div className="segmented">
          {["table", "calendar"].map((v) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {v === "table" ? (
                compact ? <List size={15} /> : <Table2 size={15} />
              ) : (
                <CalendarDays size={15} />
              )}{" "}
              {compact && v === "table" ? "List" : v}
            </button>
          ))}
        </div>
        <div className="actions" hidden={compact && pages === 1}>
          <Button
            size="sm"
            variant="outline"
            disabled={!index}
            onClick={() => setWeek(index - 1)}
          >
            Previous
          </Button>
          <small>
            {index + 1} / {pages}
          </small>
          <Button
            size="sm"
            variant="outline"
            disabled={index === pages - 1}
            onClick={() => setWeek(index + 1)}
          >
            Next
          </Button>
        </div>
      </div>
      {view === "table" && compact ? (
        <div className="record-list no-print">{visible.map(dayCard)}</div>
      ) : view === "table" ? (
        <div className="table-wrap no-print">
          <table>
            {head}
            <tbody>
              {r.slots
                .filter((s) => visible.includes(s.date))
                .map((s) => row(s, false))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="calendar-grid no-print">
          {visible.map((v) => (
            <article key={v}>
              <b>
                {label(v, { weekday: "short", day: "numeric", month: "short" })}
              </b>
              {r.slots
                .filter((s) => s.date === v)
                .map((s) => (
                  <div key={s.id} className={"calendar-duty " + s.tone}>
                    <Pill tone={s.tone}>{s.name}</Pill>
                    <small>
                      {s.start} · {name(s)}
                    </small>
                    {s.holiday && (
                      <small className="holiday">{s.holiday}</small>
                    )}
                  </div>
                ))}
            </article>
          ))}
        </div>
      )}
      <div className="print-only">
        <table>
          {head}
          <tbody>{r.slots.map((s) => row(s, true))}</tbody>
        </table>
      </div>
      {editable && (
        <div className="roster-foot no-print">
          <Button
            disabled={!!issues.length}
            onClick={() => {
              if (confirm("Finalize and lock this roster?"))
                void change(
                  (d) => finalize(d),
                  "Roster finalized and saved to history",
                );
            }}
          >
            <LockKeyhole size={15} />
            Finalize roster
          </Button>
        </div>
      )}
      {swapping && <Swap r={r} close={() => setSwapping(false)} />}
    </section>
  );
}
export function Planner() {
  const { data } = useRoster(),
    location = useLocation(),
    [open, setOpen] = useState(Boolean(location.state?.generate));
  return (
    <>
      <Title
        title="Duty roster"
        description="Generate a balanced schedule, review coverage and adjust assignments."
        action={
          <div className="current-roster-actions">
            {data.draft && (
              <ClearRosterButton key={data.draft.id} roster={data.draft} />
            )}
            <Button id="generate-roster" onClick={() => setOpen(true)}>
              <Plus size={16} />
              Generate roster
            </Button>
          </div>
        }
      />
      {data.draft ? (
        <RosterView key={data.draft.id} r={data.draft} editable />
      ) : (
        <Panel title="Draft roster">
          <Empty
            title="No current roster"
            text="Choose a period and participating doctors to start a draft."
            action={
              <Button variant="outline" asChild>
                <Link to="/history">View finalized rosters</Link>
              </Button>
            }
          />
        </Panel>
      )}
      {open && <Generator close={() => setOpen(false)} />}
    </>
  );
}
export function History() {
  const { data } = useRoster(),
    sorted = [...data.history].sort((a, b) => b.start.localeCompare(a.start)),
    [id, setId] = useState(sorted[0]?.id),
    r = sorted.find((x) => x.id === id) ?? sorted[0];
  return (
    <>
      <Title
        title="Roster history"
        description="Review finalized schedules, export assignments and print a complete roster."
      />
      {r ? (
        <>
          <label className="history-select no-print">
            Finalized roster
            <select
              id="history-period"
              value={r.id}
              onChange={(e) => setId(e.target.value)}
            >
              {sorted.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.start} to {x.end}
                </option>
              ))}
            </select>
          </label>
          <RosterView key={r.id} r={r} />
        </>
      ) : (
        <Panel title="Finalized rosters">
          <div id="history-empty" tabIndex={-1}>
            <Empty
              title="No finalized rosters yet"
              text="Finalize a completed draft to preserve its assignments here."
            />
          </div>
        </Panel>
      )}
    </>
  );
}
