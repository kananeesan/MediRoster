import { useMemo } from "react";
import { UsersRound } from "lucide-react";
import { useRoster } from "../../app/store";
import { label } from "../../domain/dates";
import type { Roster } from "../../domain/model";
import { partnerResults } from "../../domain/partners";

export function PartnerSummary({
  roster,
  draft,
}: {
  roster: Roster;
  draft: boolean;
}) {
  const { data } = useRoster();
  const results = useMemo(
    () =>
      draft ? partnerResults(data, roster) : (roster.partnerResults ?? []),
    [data, roster, draft],
  );
  if (!results.length) return null;
  const names = new Map(data.doctors.map((d) => [d.id, d.name]));
  const name = (id: string) => roster.names[id] ?? names.get(id) ?? id;
  return (
    <section className="partner-summary no-print" aria-label="Shift partners">
      <h3>
        <UsersRound size={18} aria-hidden /> Shift partners
      </h3>
      <p>
        A period counts once when either doctor works. Both need matching
        on-site hours to count as together.
      </p>
      {results.map(({ pair, together, periods, missed }) => (
        <div className="partner-result" key={pair[0]}>
          <strong>{pair.map(name).join(" & ")}</strong>
          <span>
            {periods
              ? together + " of " + periods + " duty periods together"
              : "Neither doctor has assigned duties"}
          </span>
          {!!missed.length && (
            <details>
              <summary>Why some duties are separate</summary>
              <ul>
                {missed.map((m) => (
                  <li key={m.date + m.start + m.end}>
                    {label(m.date)} · {m.start}–{m.end} · {m.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}
    </section>
  );
}
