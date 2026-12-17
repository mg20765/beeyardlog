import { useState } from "react";
import PickChips from "./PickChips.jsx";
import { fieldValues, planRename, planSetGroup } from "../utils/tidy.js";
import { recentSites, groupChoices } from "../utils/choices.js";

const FIELDS = [
  ["site", "Site"],
  ["hive", "Hive"],
  ["initials", "Initials"],
  ["group", "Group"],
];

const entries = (n) => `${n} ${n === 1 ? "entry" : "entries"}`;
const same = (a, b) =>
  String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

// Fixing names across many entries at once: a typo in a group, two spellings of a
// site, or giving a whole site a group. It always shows how many entries would
// change first, and nothing changes until the button is pressed.
export default function TidyNames({
  log,
  onApply,
  onBack,
  saveStatus,
  onBackup,
}) {
  const [field, setField] = useState("group");
  const [site, setSite] = useState(""); // for a hive: which site it is at
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");

  const [giveSite, setGiveSite] = useState("");
  const [giveGroup, setGiveGroup] = useState("");
  const [giveMessage, setGiveMessage] = useState("");

  const sites = recentSites(log, 1000);
  const values = fieldValues(log, field, { site });
  const plan = planRename(log, field, from, to, { site });
  const ready = from !== "" && to.trim() !== "";
  const joining =
    ready && values.some((v) => same(v.value, to) && !same(v.value, from));
  const choices =
    field === "group" ? groupChoices(log) : values.map((v) => v.value);

  const givePlan = planSetGroup(log, giveSite, giveGroup);
  const giveReady = giveSite !== "" && giveGroup.trim() !== "";

  const chooseField = (next) => {
    setField(next);
    setSite("");
    setFrom("");
    setTo("");
    setMessage("");
  };

  const rename = async () => {
    const changed = await onApply(plan);
    setMessage(`Changed ${entries(changed)}.`);
    setFrom("");
    setTo("");
  };

  const giveToSite = async () => {
    const changed = await onApply(givePlan);
    setGiveMessage(`Changed ${entries(changed)}.`);
    setGiveGroup("");
  };

  return (
    <div className="hive-tidy">
      <button type="button" className="hive-btn-outline" onClick={onBack}>
        <span aria-hidden="true">← </span>Back to hives
      </button>
      <h2 className="hive-tidy-title">Tidy names</h2>

      <div className="hive-missing-warning">
        <p>Save a backup first, because this changes many entries at once.</p>
        <p className={`hive-save-status hive-save-status--${saveStatus.level}`}>
          {saveStatus.text}
        </p>
        <button type="button" className="hive-btn-add" onClick={onBackup}>
          Save backup (JSON)
        </button>
      </div>

      <div className="hive-tidy-section">
        <p className="hive-section__title">Rename everywhere</p>
        <PickChips
          label="What to fix"
          caption="What do you want to fix?"
          choices={FIELDS.map(([, label]) => label)}
          selected={FIELDS.find(([key]) => key === field)[1]}
          onPick={(label) =>
            chooseField(FIELDS.find(([, l]) => l === label)[0])
          }
        />

        {field === "hive" && (
          <div className="hive-field">
            <label className="hive-label" htmlFor="tidy-site-for-hive">
              At which site?
            </label>
            <select
              id="tidy-site-for-hive"
              className="hive-input"
              value={site}
              onChange={(e) => {
                setSite(e.target.value);
                setFrom("");
              }}
            >
              <option value="">Choose a site…</option>
              {sites.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="hive-field">
          <label className="hive-label" htmlFor="tidy-from">
            Change this
          </label>
          <select
            id="tidy-from"
            className="hive-input"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setMessage("");
            }}
          >
            <option value="">Choose a name…</option>
            {values.map((v) => (
              <option key={v.value} value={v.value}>
                {v.value} ({entries(v.count)})
              </option>
            ))}
          </select>
        </div>

        <div className="hive-field">
          <label className="hive-label" htmlFor="tidy-to">
            To this
          </label>
          <input
            id="tidy-to"
            className="hive-input"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setMessage("");
            }}
            placeholder="The right name"
          />
        </div>
        <PickChips
          label="Tap the right name"
          caption="Or tap the right name"
          choices={choices}
          selected={to}
          onPick={(name) => {
            setTo(name);
            setMessage("");
          }}
        />

        {ready && (
          <p className="hive-tidy-preview">
            {plan.length === 0
              ? "Nothing to change."
              : `This will change ${entries(plan.length)}.`}
            {joining &&
              ` "${to.trim()}" already exists, so these will be joined with it.`}
          </p>
        )}
        <button
          type="button"
          className="hive-btn-add"
          disabled={plan.length === 0}
          onClick={rename}
        >
          Rename
        </button>
        {message && (
          <p role="status" className="hive-tidy-done">
            {message}
          </p>
        )}
      </div>

      <div className="hive-tidy-section">
        <p className="hive-section__title">Give a site a group</p>
        <div className="hive-field">
          <label className="hive-label" htmlFor="tidy-group-site">
            Site
          </label>
          <select
            id="tidy-group-site"
            className="hive-input"
            value={giveSite}
            onChange={(e) => {
              setGiveSite(e.target.value);
              setGiveMessage("");
            }}
          >
            <option value="">Choose a site…</option>
            {sites.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <PickChips
          label="Group to give"
          caption="Tap the group"
          choices={groupChoices(log)}
          selected={giveGroup}
          onPick={(name) => {
            setGiveGroup(name);
            setGiveMessage("");
          }}
        />
        {giveReady && (
          <p className="hive-tidy-preview">
            {givePlan.length === 0
              ? "Nothing to change."
              : `This will set the group to ${giveGroup.trim()} on ${entries(givePlan.length)}.`}
          </p>
        )}
        <button
          type="button"
          className="hive-btn-add"
          disabled={givePlan.length === 0}
          onClick={giveToSite}
        >
          Set group
        </button>
        {giveMessage && (
          <p role="status" className="hive-tidy-done">
            {giveMessage}
          </p>
        )}
      </div>
    </div>
  );
}
