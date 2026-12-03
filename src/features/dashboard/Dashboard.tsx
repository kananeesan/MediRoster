import { ClearRosterButton } from "../rosters/ClearRosterButton";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  ArrowUpRight,
  CircleDot,
  Clock3,
  UsersRound,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useRoster } from "../../app/store";
import { Button } from "../../components/ui/button";
import { Avatar, BadgeIcon, Empty, Panel, Pill } from "../../components/shared";
import { dates, label, today } from "../../domain/dates";
import { totals } from "../../domain/scheduling";
function Metric({
  name,
  value,
  detail,
  icon: Icon,
  tone,
  to,
}: {
  name: string;
  value: number;
  detail: string;
  icon: LucideIcon;
  tone: string;
  to: string;
}) {
  return (
    <Link className={"metric metric-" + tone} to={to}>
      <div className="metric-top">
        <span className={"metric-icon " + tone}>
          <Icon size={19} />
        </span>
        <ArrowUpRight className="metric-arrow" size={17} />
      </div>
      <span className="metric-label">{name}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </Link>
  );
}
export function Dashboard() {
  const { data, change } = useRoster(),
    r = data.draft;
  const range = r ? dates(r.start, r.end) : [],
    [selected, setSelected] = useState(
      range.includes(today()) ? today() : (range[0] ?? today()),
    );
  const activeDate = range.includes(selected) ? selected : range[0],
    week = Math.max(0, Math.floor(range.indexOf(activeDate) / 7)),
    shown = range.slice(week * 7, week * 7 + 7);
  const slots = r?.slots ?? [],
    filled = slots.filter((s) => s.doctor).length,
    coverage = slots.length ? Math.round((100 * filled) / slots.length) : 0;
  const stats = totals(slots),
    team = data.doctors.filter((d) => r?.doctorIds.includes(d.id)),
    chart = team.map((d) => ({
      name: d.name.replace(/^Dr\.?\s*/, ""),
      doctor: d.name,
      shifts: stats.get(d.id)?.count ?? 0,
    }));
  const daySlots = slots.filter((s) => s.date === activeDate);
  const link = (path: string, title: string) => (
    <Link className="text-link" to={path}>
      {title}
      <ArrowRight size={14} />
    </Link>
  );
  return (
    <>
      <header className="overview-hero">
        <div className="hero-content">
          <div className="hero-date">
            <CalendarDays size={15} />
            {label(today(), {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </div>
          <h1>Duty overview</h1>
          <div className="current-roster-actions">
            <Button asChild>
              <Link
                id="generate-roster"
                to="/roster"
                state={{ generate: true }}
              >
                <CalendarPlus size={17} />
                Generate roster
              </Link>
            </Button>
            {r && <ClearRosterButton key={r.id} roster={r} />}
          </div>
        </div>
        <section className="hero-coverage" aria-label="Roster coverage">
          <div
            className="coverage-ring"
            role="progressbar"
            aria-label="Roster coverage"
            aria-valuenow={coverage}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{
              background: `conic-gradient(var(--green) ${coverage}%, var(--line) 0)`,
            }}
          >
            <strong>
              {coverage}
              <span>%</span>
            </strong>
          </div>
          <div className="coverage-details">
            <Pill tone="mint">{r ? "Current draft" : "No current roster"}</Pill>
            <h2>Roster coverage</h2>
            <p>
              {r
                ? filled + " of " + slots.length + " positions filled"
                : "Generate a draft to see coverage."}
            </p>
            <small>
              <Clock3 size={13} />
              {r?.rest ?? data.rest}h minimum rest
            </small>
          </div>
        </section>
      </header>
      <div className="metrics">
        <Metric
          to="/doctors"
          name="Active doctors"
          value={data.doctors.filter((d) => d.active).length}
          detail="Available for roster selection"
          icon={UsersRound}
          tone="teal"
        />
        <Metric
          to="/roster"
          name="Scheduled duties"
          value={filled}
          detail="Assigned in this roster"
          icon={CalendarDays}
          tone="blue"
        />
        <Metric
          to="/roster"
          name="Open positions"
          value={slots.length - filled}
          detail={
            slots.length && !(slots.length - filled)
              ? "All positions assigned"
              : "Awaiting assignment"
          }
          icon={CircleDot}
          tone="amber"
        />
        <Metric
          to="/history"
          name="Finalized rosters"
          value={data.history.length}
          detail="Saved in roster history"
          icon={ClipboardList}
          tone="violet"
        />
      </div>
      <div className="dash-grid">
        <Panel
          title="Duty schedule"
          aside={
            r
              ? link("/roster", "View roster")
              : link("/history", "View history")
          }
        >
          {r ? (
            <>
              <div className="schedule-period">
                <CalendarDays size={16} />
                <b>
                  {label(shown[0])} –{" "}
                  {label(shown.at(-1)!, {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </b>
                <div className="period-arrows">
                  <button
                    aria-label="Previous week"
                    disabled={!week}
                    onClick={() => setSelected(range[(week - 1) * 7])}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    aria-label="Next week"
                    disabled={(week + 1) * 7 >= range.length}
                    onClick={() => setSelected(range[(week + 1) * 7])}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
              <div className="date-strip">
                {shown.map((v) => (
                  <button
                    key={v}
                    aria-pressed={v === activeDate}
                    onClick={() => setSelected(v)}
                  >
                    <small>{label(v, { weekday: "short" })}</small>
                    <b>{Number(v.slice(-2))}</b>
                    <i className={v === today() ? "today-dot" : ""} />
                  </button>
                ))}
              </div>
              <div className="day-heading">
                <b>
                  {activeDate === today()
                    ? "Today’s duties"
                    : label(activeDate, { weekday: "long" }) + " duties"}
                </b>
                <span>{daySlots.length} positions</span>
              </div>
              <div className="duty-list">
                {daySlots.map((s) => {
                  const doc = data.doctors.find((d) => d.id === s.doctor),
                    name = r.names[s.doctor] || doc?.name;
                  return (
                    <div className="duty-line" key={s.id}>
                      <BadgeIcon tone={s.tone} night={s.night} />
                      <div className="duty-desc">
                        <b>{s.name}</b>
                        <small>
                          {s.start} – {s.end}
                          {s.end < s.start ? " (+1)" : ""}
                        </small>
                      </div>
                      <div className="assigned">
                        {name && <Avatar name={name} />}
                        <span>{name || "Open position"}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <Empty
              title="No current roster"
              text="Generate a roster to view daily assignments."
            />
          )}
        </Panel>
        <Panel title="Doctor workload" aside={link("/reports", "View reports")}>
          <div className="chart-sub">
            <span>
              <i />
              Assigned shifts
            </span>
            <span>{r ? "Selected roster period" : "No roster selected"}</span>
          </div>
          {chart.length ? (
            <div className="chart">
              <ResponsiveContainer
                width="100%"
                height={Math.max(220, chart.length * 34)}
              >
                <BarChart
                  data={chart}
                  layout="vertical"
                  margin={{ top: 4, right: 26, left: 4, bottom: 4 }}
                  barSize={10}
                >
                  <CartesianGrid
                    stroke="var(--line)"
                    horizontal={false}
                    strokeDasharray="3 5"
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: "var(--muted)" }}
                  />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={109}
                    interval={0}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "var(--muted)" }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--raised)" }}
                    contentStyle={{ borderRadius: 8, borderColor: "var(--line)", backgroundColor: "var(--field)", color: "var(--ink)" }}
                  />
                  <Bar
                    name="Assigned shifts"
                    dataKey="shifts"
                    fill="var(--violet)"
                    background={{ fill: "var(--raised)", radius: 8 }}
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty
              title="No assignments to compare"
              text="Choose a roster team to see their workload."
            />
          )}
        </Panel>
      </div>
      {data.sample && (
        <div className="sample-note">
          <span>Sample workspace with fictional doctors and rosters.</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (
                confirm(
                  "Start an empty workspace? This removes all doctors, rosters, holidays and edits in this sample workspace. Your shift templates and rest setting will be kept.",
                )
              )
                void change(
                  (d) => ({
                    ...d,
                    sample: false,
                    doctors: [],
                    draft: null,
                    history: [],
                    holidays: [],
                  }),
                  "Workspace ready for your team",
                );
            }}
          >
            Start with my team
          </Button>
        </div>
      )}
    </>
  );
}
