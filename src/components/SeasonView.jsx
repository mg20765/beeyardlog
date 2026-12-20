import { useMemo, useState } from "react";
import MonthChart from "./MonthChart.jsx";
import {
  PLOT,
  columnPath,
  dayPosition,
  niceTicks,
  scaleY,
} from "../utils/chartScale.js";
import { TREAT_AT_PER_100 } from "../utils/mites.js";
import { todayLocal } from "../utils/date.js";
import {
  POPULATION_ORDER,
  seasonLabel,
  seasonMonths,
  seasonsInLog,
  seasonStartYear,
  entryGroup,
  entriesFor,
  checksPerMonth,
  broodByMonth,
  populationByMonth,
  mitePoints,
  treatmentFeedingByMonth,
  honeyByMonth,
} from "../utils/season.js";

const clean = (v) => String(v ?? "").trim();
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const distinct = (values) =>
  [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
const BAR = 18; // columns stay slim: never wider than 24
const GAP = 2; // a thin gap of page colour between touching marks
const ROUND = 4;
const plotWidth = PLOT.width - PLOT.left - PLOT.right;
const plotHeight = PLOT.height - PLOT.top - PLOT.bottom;

function Filter({ id, label, value, onChange, children }) {
  return (
    <div className="hive-season-filter">
      <label className="hive-label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="hive-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
    </div>
  );
}

function ChecksChart({ months, counts }) {
  const top = Math.max(...counts, 0);
  const readouts = months.map(
    (m, i) => `${m.label}: ${plural(counts[i], "check")}`,
  );
  return (
    <MonthChart
      id="season-checks"
      whole
      title="Checks per month"
      caption="How many hive checks you logged each month."
      months={months}
      top={top}
      empty={top === 0}
      emptyText="No checks logged in this season yet."
      readouts={readouts}
      tableHead={["Month", "Checks"]}
      tableRows={months.map((m, i) => [m.label, counts[i]])}
      marks={({ x, y, axisY }) =>
        counts.map((n, i) => (
          <path
            key={months[i].key}
            className="hive-fill-c1"
            d={columnPath(x(i) - BAR / 2, y(n), BAR, axisY - y(n), ROUND)}
          />
        ))
      }
    />
  );
}

function BroodChart({ months, brood }) {
  const readouts = months.map((m, i) =>
    brood[i].count
      ? `${m.label}: about ${brood[i].average}% brood, from ${plural(brood[i].count, "check")}`
      : `${m.label}: no brood coverage recorded`,
  );
  const hasData = brood.some((b) => b.count > 0);
  return (
    <MonthChart
      id="season-brood"
      title="Brood coverage"
      caption="The average brood coverage (%) of the checks in each month."
      months={months}
      top={100}
      unit="%"
      empty={!hasData}
      emptyText="No brood coverage recorded in this season yet."
      readouts={readouts}
      tableHead={["Month", "Average brood %", "Checks counted"]}
      tableRows={months.map((m, i) => [
        m.label,
        brood[i].average ?? "–",
        brood[i].count,
      ])}
      marks={({ x, y }) => {
        // The line breaks where a month has no number, rather than guessing.
        const runs = [];
        brood.forEach((b, i) => {
          if (b.average == null) runs.push(null);
          else if (runs.length && runs[runs.length - 1])
            runs[runs.length - 1].push([x(i), y(b.average)]);
          else runs.push([[x(i), y(b.average)]]);
        });
        return (
          <>
            {runs
              .filter((r) => r && r.length > 1)
              .map((r, k) => (
                <polyline
                  key={k}
                  className="hive-line hive-stroke-c1"
                  points={r.map((p) => p.join(",")).join(" ")}
                />
              ))}
            {brood.map((b, i) =>
              b.average == null ? null : (
                <circle
                  key={months[i].key}
                  className="hive-dot hive-fill-c1"
                  cx={x(i)}
                  cy={y(b.average)}
                  r="4.5"
                />
              ),
            )}
          </>
        );
      }}
    />
  );
}

function PopulationChart({ months, pop }) {
  const totals = pop.map((p) => POPULATION_ORDER.reduce((s, k) => s + p[k], 0));
  const top = Math.max(...totals, 0);
  const readouts = months.map((m, i) =>
    totals[i]
      ? `${m.label}: ${POPULATION_ORDER.map((k) => `${pop[i][k]} ${k.toLowerCase()}`).join(", ")}`
      : `${m.label}: no population recorded`,
  );
  return (
    <MonthChart
      id="season-population"
      whole
      title="Population"
      caption="How the colonies looked at each check: Low, Medium or Heavy."
      months={months}
      top={top}
      empty={top === 0}
      emptyText="No population recorded in this season yet."
      legend={POPULATION_ORDER.map((k, i) => ({ label: k, tone: `p${i + 1}` }))}
      readouts={readouts}
      tableHead={["Month", ...POPULATION_ORDER]}
      tableRows={months.map((m, i) => [
        m.label,
        ...POPULATION_ORDER.map((k) => pop[i][k]),
      ])}
      marks={({ x, y }) =>
        pop.map((p, i) => {
          // Stack Low, Medium, Heavy from the bottom; the top piece has the rounded end.
          const last = POPULATION_ORDER.findLast((k) => p[k] > 0);
          let used = 0;
          return POPULATION_ORDER.map((k, s) => {
            if (!p[k]) return null;
            const yTop = y(used + p[k]);
            const height = y(used) - yTop;
            used += p[k];
            const key = `${months[i].key}-${k}`;
            const cls = `hive-fill-p${s + 1} hive-seg`;
            return k === last ? (
              <path
                key={key}
                className={cls}
                d={columnPath(x(i) - BAR / 2, yTop, BAR, height, ROUND)}
              />
            ) : (
              <rect
                key={key}
                className={cls}
                x={x(i) - BAR / 2}
                y={yTop}
                width={BAR}
                height={height}
              />
            );
          });
        })
      }
    />
  );
}

function TreatFeedChart({ months, tf }) {
  const top = Math.max(...tf.map((t) => Math.max(t.treatment, t.feeding)), 0);
  const w = 10;
  const readouts = months.map(
    (m, i) =>
      `${m.label}: ${plural(tf[i].treatment, "check")} with a treatment, ${plural(tf[i].feeding, "check")} with feeding`,
  );
  return (
    <MonthChart
      id="season-treat-feed"
      whole
      title="Treatments and feeding"
      caption="How many checks each month included a treatment, and how many included feeding."
      months={months}
      top={top}
      empty={top === 0}
      emptyText="No treatments or feeding logged in this season yet."
      legend={[
        { label: "Treatment", tone: "c1" },
        { label: "Feeding", tone: "c2" },
      ]}
      readouts={readouts}
      tableHead={["Month", "Checks with a treatment", "Checks with feeding"]}
      tableRows={months.map((m, i) => [
        m.label,
        tf[i].treatment,
        tf[i].feeding,
      ])}
      marks={({ x, y, axisY }) =>
        tf.map((t, i) => (
          <g key={months[i].key}>
            <path
              className="hive-fill-c1"
              d={columnPath(
                x(i) - w - GAP / 2,
                y(t.treatment),
                w,
                axisY - y(t.treatment),
                ROUND,
              )}
            />
            <path
              className="hive-fill-c2"
              d={columnPath(
                x(i) + GAP / 2,
                y(t.feeding),
                w,
                axisY - y(t.feeding),
                ROUND,
              )}
            />
          </g>
        ))
      }
    />
  );
}

function HoneyChart({ months, kg }) {
  const top = Math.max(...kg, 0);
  const readouts = months.map((m, i) => `${m.label}: ${kg[i]} kg of honey`);
  return (
    <MonthChart
      id="season-honey"
      title="Honey taken"
      caption="Kilograms of honey you recorded each month."
      months={months}
      top={top}
      unit="kg"
      readouts={readouts}
      tableHead={["Month", "Honey (kg)"]}
      tableRows={months.map((m, i) => [m.label, kg[i]])}
      marks={({ x, y, axisY }) =>
        kg.map((n, i) => (
          <path
            key={months[i].key}
            className="hive-fill-c2"
            d={columnPath(x(i) - BAR / 2, y(n), BAR, axisY - y(n), ROUND)}
          />
        ))
      }
    />
  );
}

// Each mite result as a dot along the season. Anything at or over the treatment
// line is a red diamond, so it doesn't rely on colour alone.
function MitesChart({ months, points, season }) {
  const topValue = Math.max(
    ...points.map((p) => p.value),
    TREAT_AT_PER_100 * 1.3,
  );
  const { max } = niceTicks(topValue);
  const placed = points
    .map((p) => ({ ...p, pos: dayPosition(p.date, season) }))
    .filter((p) => p.pos != null);
  const px = (p) => PLOT.left + 8 + p.pos * (plotWidth - 16);
  const label = (p) =>
    `${p.date}, ${p.site}${p.hive && p.hive !== p.site ? ` ${p.hive}` : ""}: ${p.value} per 100 bees${p.over ? " – time to treat" : ""}`;
  return (
    <MonthChart
      id="season-mites"
      title="Mites per 100 bees"
      caption={`Each mite check. At ${TREAT_AT_PER_100} or more per 100 bees it is time to think about treating.`}
      months={months}
      top={topValue}
      empty={placed.length === 0}
      emptyText="No mite checks recorded in this season yet."
      legend={[
        { label: "Mite check", tone: "c1", shape: "dot" },
        {
          label: `At or over ${TREAT_AT_PER_100} per 100`,
          tone: "crit",
          shape: "diamond",
        },
      ]}
      readouts={placed.map(label)}
      hitAreas={placed.map((p, i) => ({
        key: `${p.date}-${i}`,
        cx: px(p),
        width: 24,
        label: label(p),
      }))}
      tableHead={[
        "Date",
        "Site",
        "Hive",
        "Mites per 100 bees",
        "Time to treat?",
      ]}
      tableRows={placed.map((p) => [
        p.date,
        p.site,
        p.hive,
        p.value,
        p.over ? "Yes" : "No",
      ])}
      extra={({ y }) => {
        const yy = scaleY(TREAT_AT_PER_100, max, PLOT.top, plotHeight);
        return (
          <g>
            <line
              className="hive-threshold"
              x1={PLOT.left}
              x2={PLOT.width - PLOT.right}
              y1={yy}
              y2={yy}
            />
            <text
              className="hive-threshold-label"
              x={PLOT.width - PLOT.right}
              y={yy - 5}
              textAnchor="end"
            >
              Treat at {TREAT_AT_PER_100} per 100
            </text>
            {placed.map((p, i) => {
              const cx = px(p);
              const cy = y(p.value);
              return p.over ? (
                <path
                  key={i}
                  className="hive-dot hive-fill-crit"
                  d={`M${cx},${cy - 6} L${cx + 6},${cy} L${cx},${cy + 6} L${cx - 6},${cy} Z`}
                />
              ) : (
                <circle
                  key={i}
                  className="hive-dot hive-fill-c1"
                  cx={cx}
                  cy={cy}
                  r="4.5"
                />
              );
            })}
          </g>
        );
      }}
      marks={() => null}
    />
  );
}

// Seasonal graphs built from the saved log. Pick a season (1 July to 30 June)
// and narrow by site, group or person; every graph also has a table.
export default function SeasonView({ log }) {
  const today = todayLocal();
  const seasons = useMemo(() => seasonsInLog(log, today), [log, today]);
  const [season, setSeason] = useState(() => seasonStartYear(today));
  const [site, setSite] = useState("");
  const [group, setGroup] = useState("");
  const [who, setWho] = useState("");

  const sites = distinct(log.map((r) => clean(r["Yard #"])));
  const groups = distinct(log.map((r) => entryGroup(log, r)));
  const people = distinct(log.map((r) => clean(r.Initials).toUpperCase()));

  const months = seasonMonths(season);
  const entries = entriesFor(log, { season, site, group, initials: who });
  const kg = honeyByMonth(entries, months);
  const hasHoney = kg.some((n) => n > 0);

  return (
    <div className="hive-season">
      <div className="hive-gear">
        <p className="hive-section__title">Season</p>
        <div className="hive-season-filters">
          <Filter
            id="season-pick"
            label="Season"
            value={season}
            onChange={(v) => setSeason(Number(v))}
          >
            {seasons.map((s) => (
              <option key={s} value={s}>
                {seasonLabel(s)}
              </option>
            ))}
          </Filter>
          <Filter id="season-site" label="Site" value={site} onChange={setSite}>
            <option value="">All sites</option>
            {sites.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Filter>
          <Filter
            id="season-group"
            label="Group"
            value={group}
            onChange={setGroup}
          >
            <option value="">All groups</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </Filter>
          {people.length > 0 && (
            <Filter id="season-who" label="Whose" value={who} onChange={setWho}>
              <option value="">Everyone</option>
              {people.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Filter>
          )}
        </div>
        <p className="hive-chart__caption">
          {plural(entries.length, "check")} in {seasonLabel(season)}.
        </p>
      </div>

      <ChecksChart months={months} counts={checksPerMonth(entries, months)} />
      <BroodChart months={months} brood={broodByMonth(entries, months)} />
      <PopulationChart
        months={months}
        pop={populationByMonth(entries, months)}
      />
      <MitesChart
        months={months}
        points={mitePoints(entries)}
        season={season}
      />
      <TreatFeedChart
        months={months}
        tf={treatmentFeedingByMonth(entries, months)}
      />
      {hasHoney && <HoneyChart months={months} kg={kg} />}
    </div>
  );
}
