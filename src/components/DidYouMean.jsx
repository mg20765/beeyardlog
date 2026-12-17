import { closestMatch } from "../utils/suggest.js";

// "Did you mean Pollination?" when what was typed is almost a name already used.
// It never blocks saving: it only offers a one-tap fix.
export default function DidYouMean({ value, options, onUse }) {
  const match = closestMatch(value, options);
  if (!match) return null;
  return (
    <p className="hive-did-you-mean">
      Did you mean <strong>{match}</strong>?{" "}
      <button type="button" className="hive-chip" onClick={() => onUse(match)}>
        Use {match}
      </button>
    </p>
  );
}
