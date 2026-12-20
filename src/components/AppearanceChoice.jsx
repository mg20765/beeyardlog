import PickChips from "./PickChips.jsx";

const LABELS = { auto: "Match my phone", light: "Light", dark: "Dark" };

// Light, dark, or whatever the phone is set to. The page changes the moment one
// is tapped.
export default function AppearanceChoice({ theme, onChange }) {
  const byLabel = Object.fromEntries(
    Object.entries(LABELS).map(([key, label]) => [label, key]),
  );
  return (
    <div className="hive-gear">
      <p className="hive-section__title">Appearance</p>
      <PickChips
        label="Appearance"
        caption="Choose how the app looks"
        choices={Object.values(LABELS)}
        selected={LABELS[theme]}
        onPick={(label) => onChange(byLabel[label])}
      />
    </div>
  );
}
