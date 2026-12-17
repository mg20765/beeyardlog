import FieldError from "./FieldError.jsx";
import PickChips from "./PickChips.jsx";
import DidYouMean from "./DidYouMean.jsx";
import {
  recentSites,
  hivesAtSite,
  recentInitials,
  groupChoices,
} from "../utils/choices.js";

// Which hive this is, who is checking it, and which group it belongs to. Under
// each box are buttons to tap from what has been logged, so names are picked
// rather than typed, and a near-miss gets a "Did you mean?" instead of a typo.
export default function HiveDetailsSection({
  form,
  set,
  hiveIdError,
  groups = [],
  log = [],
}) {
  const sites = recentSites(log);
  const hivesHere = hivesAtSite(log, form.yardNo);
  const people = recentInitials(log);
  const groupOptions = groupChoices(log);
  const pick = (key) => (value) => set(key)(value);

  return (
    <div className="hive-section">
      <p className="hive-section__title">Hive details</p>
      <div className="hive-row2">
        <div className="hive-field">
          <label className="hive-label" htmlFor="field-yardNo">
            Yard # or name
          </label>
          <input
            className="hive-input"
            value={form.yardNo}
            id="field-yardNo"
            onChange={set("yardNo")}
            placeholder="e.g. Y2 or Orchard"
          />
        </div>
        <div className="hive-field">
          <label className="hive-label" htmlFor="field-hiveId">
            Hive ID
          </label>
          <input
            className={`hive-input${hiveIdError ? " hive-input--error" : ""}`}
            value={form.hiveId}
            id="field-hiveId"
            onChange={set("hiveId")}
            placeholder="e.g. H1 or Rosie"
          />
          {hiveIdError && (
            <p className="hive-field-error">Hive ID is required</p>
          )}
        </div>
      </div>
      <DidYouMean
        value={form.yardNo}
        options={recentSites(log, 1000)}
        onUse={pick("yardNo")}
      />
      <DidYouMean
        value={form.hiveId}
        options={hivesAtSite(log, form.yardNo, 1000)}
        onUse={pick("hiveId")}
      />
      <PickChips
        label="Sites"
        caption="Tap a site"
        choices={sites}
        selected={form.yardNo}
        onPick={pick("yardNo")}
      />
      <PickChips
        label="Hives at this site"
        caption="Tap a hive at this site"
        choices={hivesHere}
        selected={form.hiveId}
        onPick={pick("hiveId")}
      />
      <div className="hive-row2">
        <div className="hive-field">
          <label className="hive-label" htmlFor="field-initials">
            Initials
          </label>
          <input
            className="hive-input"
            value={form.initials}
            id="field-initials"
            onChange={set("initials")}
            placeholder="e.g. MG"
            maxLength={6}
            autoCapitalize="characters"
          />
        </div>
        <div className="hive-field">
          <label className="hive-label" htmlFor="field-group">
            Group
          </label>
          <input
            className="hive-input"
            value={form.group}
            id="field-group"
            onChange={set("group")}
            placeholder="e.g. Pollination"
            list="group-suggestions"
          />
          <datalist id="group-suggestions">
            {groups.map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
        </div>
      </div>
      <DidYouMean
        value={form.group}
        options={groupOptions}
        onUse={pick("group")}
      />
      <PickChips
        label="People"
        caption="Tap who is checking"
        choices={people}
        selected={form.initials}
        onPick={pick("initials")}
      />
      <PickChips
        label="Groups"
        caption="Tap a group"
        choices={groupOptions}
        selected={form.group}
        onPick={pick("group")}
      />
      <div className="hive-field">
        <label className="hive-label" htmlFor="field-date">
          Date
        </label>
        <input
          className="hive-input"
          id="field-date"
          type="date"
          value={form.date}
          onChange={set("date")}
        />
        <FieldError name="date" />
      </div>
    </div>
  );
}
