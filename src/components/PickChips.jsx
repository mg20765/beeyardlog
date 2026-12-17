// A row of buttons to tap instead of typing. The one that matches the box shows
// as chosen. Nothing is drawn when there is nothing to choose from.
export default function PickChips({
  label,
  caption,
  choices,
  selected,
  onPick,
}) {
  if (choices.length === 0) return null;
  const chosen = String(selected ?? "")
    .trim()
    .toLowerCase();
  return (
    <div className="hive-chips-block">
      <p className="hive-chips-caption">{caption}</p>
      <div className="hive-chips" role="group" aria-label={label}>
        {choices.map((choice) => {
          const on = choice.toLowerCase() === chosen;
          return (
            <button
              key={choice}
              type="button"
              className={`hive-chip${on ? " hive-chip--on" : ""}`}
              aria-pressed={on}
              onClick={() => onPick(choice)}
            >
              {choice}
            </button>
          );
        })}
      </div>
    </div>
  );
}
