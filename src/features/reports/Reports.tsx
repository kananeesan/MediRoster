import { useState } from "react";
import { useRoster } from "../../app/store";
import { allFinal, emptyStats, totals } from "../../domain/scheduling";
import { Avatar, Empty, Panel, Title } from "../../components/shared";
export function Reports() {
  const { data } = useRoster(),
    [period, setPeriod] = useState("draft"),
    [tab, setTab] = useState("workload");
  const selected =
    period === "draft" ? data.draft : data.history.find((r) => r.id === period);
  const priorSlots = allFinal(data).filter(
      (s) => !selected || s.date < selected.start,
    ),
    previous = totals(priorSlots),
    current = totals(selected?.slots ?? []);
  const names = Object.assign(
    {},
    ...data.history.map((r) => r.names),
    Object.fromEntries(data.doctors.map((d) => [d.id, d.name])),
    selected?.names,
  );
  const ids = [
    ...new Set([
      ...data.doctors.map((d) => d.id),
      ...previous.keys(),
      ...current.keys(),
    ]),
  ];
  const holidaySlots = [...priorSlots, ...(selected?.slots ?? [])]
    .filter((s) => s.holiday && s.doctor)
    .sort((a, b) => b.date.localeCompare(a.date));
  const counts = (selected?.doctorIds ?? []).map(
    (id) => current.get(id)?.count ?? 0,
  );
  return (
    <>
      <Title
        title="Workload reports"
        description="Compare roster assignments with previous finalized duties and review holiday rotation."
      />
      <div className="report-filters">
        <div className="segmented">
          {["workload", "holiday rotation"].map((x) => (
            <button key={x} aria-pressed={x === tab} onClick={() => setTab(x)}>
              {x}
            </button>
          ))}
        </div>
        <select
          aria-label="Reporting roster"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option value="draft">Current draft</option>
          {[...data.history]
            .sort((a, b) => b.start.localeCompare(a.start))
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.start} to {r.end}
              </option>
            ))}
        </select>
      </div>
      <Panel
        title={
          tab === "workload" ? "Doctor workload" : "Public holiday rotation"
        }
        aside={
          tab === "workload" && counts.length > 0 ? (
            <small>
              Shift count spread · {Math.max(...counts) - Math.min(...counts)}
            </small>
          ) : undefined
        }
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {(tab === "workload"
                  ? [
                      "Doctor",
                      "Prior shifts",
                      "Roster shifts",
                      "Roster hours",
                      "Nights",
                      "Weekends",
                      "Prior hours",
                    ]
                  : [
                      "Doctor",
                      "Prior holiday duties",
                      "Roster holiday duties",
                      "Total",
                    ]
                ).map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ids.map((id) => {
                const p = previous.get(id) ?? emptyStats(),
                  c = current.get(id) ?? emptyStats();
                return (
                  <tr key={id}>
                    <td>
                      <div className="person">
                        <Avatar name={names[id] ?? id} />
                        <b>{names[id] ?? id}</b>
                      </div>
                    </td>
                    {(tab === "workload"
                      ? [
                          p.count,
                          c.count,
                          +c.hours.toFixed(2),
                          c.night,
                          c.weekend,
                          +p.hours.toFixed(2),
                        ]
                      : [p.holiday, c.holiday, p.holiday + c.holiday]
                    ).map((n, i) => (
                      <td key={i}>{n}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      {tab !== "workload" && (
        <Panel title="Holiday duty records">
          {holidaySlots.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Holiday</th>
                    <th>Shift</th>
                    <th>Doctor</th>
                  </tr>
                </thead>
                <tbody>
                  {holidaySlots.map((s) => (
                    <tr key={s.id}>
                      <td>{s.date}</td>
                      <td>{s.holiday}</td>
                      <td>{s.name}</td>
                      <td>
                        {data.history.find(
                          (r) => s.date >= r.start && s.date <= r.end,
                        )?.names[s.doctor] ?? names[s.doctor]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No holiday duties in this period"
              text="Assigned holiday duties appear here after a marked date is scheduled."
            />
          )}
        </Panel>
      )}
    </>
  );
}
