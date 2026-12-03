import { useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Trash2 } from "lucide-react";
import { useRoster } from "../../app/store";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/shared";
import { label } from "../../domain/dates";
import { clearDraft, deleteFinalizedRoster } from "../../domain/scheduling";
import type { Roster } from "../../domain/model";

export function ClearRosterButton({
  roster,
  finalized = false,
}: {
  roster: Roster;
  finalized?: boolean;
}) {
  const action = finalized ? "Delete finalized roster" : "Clear current roster";
  const { change } = useRoster();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const assigned = roster.slots.filter((slot) => slot.doctor).length;

  async function remove() {
    setSaving(true);
    const saved = await change(
      (data) =>
        finalized
          ? deleteFinalizedRoster(data, roster.id)
          : clearDraft(data, roster.id),
      finalized ? "Finalized roster deleted." : "Current roster cleared.",
    );
    if (saved) {
      setOpen(false);
      requestAnimationFrame(() =>
        (finalized
          ? (document.getElementById("history-period") ??
            document.getElementById("history-empty"))
          : document.getElementById("generate-roster")
        )?.focus(),
      );
    }
    setSaving(false);
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="clear-roster-trigger"
        onClick={() => setOpen(true)}
      >
        <Trash2 size={16} aria-hidden />
        {action}
      </Button>
      {open &&
        createPortal(
          <Dialog
            title={action + "?"}
            close={() => {
              if (!saving) setOpen(false);
            }}
          >
            <div className="clear-roster-dialog">
              <div className="clear-period">
                <CalendarDays size={21} aria-hidden />
                <div>
                  <b>
                    {label(roster.start, { dateStyle: "medium" })} –{" "}
                    {label(roster.end, { dateStyle: "medium" })}
                  </b>
                  <small>
                    {roster.slots.length} duty positions · {assigned} assigned
                  </small>
                </div>
              </div>
              <p>
                {finalized
                  ? "This permanently deletes this roster from history. Its duties will also be removed from workload reports and future duty rotation calculations."
                  : "This removes the draft and its manual adjustments. You can generate a new roster for these dates."}
              </p>
              <footer className="form-actions">
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => setOpen(false)}
                >
                  Keep roster
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={saving}
                  onClick={remove}
                >
                  <Trash2 size={15} />
                  {saving
                    ? "Saving…"
                    : finalized
                      ? "Delete roster"
                      : "Clear roster"}
                </Button>
              </footer>
            </div>
          </Dialog>,
          document.body,
        )}
    </>
  );
}
