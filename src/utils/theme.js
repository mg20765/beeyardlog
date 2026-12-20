// How the app looks: following the phone's light or dark setting ("auto"), or
// light or dark whatever the phone says. The choice is kept on the phone and
// shown by marking the page (data-theme); with no mark the app follows the phone.
// `storage` and `root` are passed in so this can be unit tested.

export const THEMES = ["auto", "light", "dark"];

const KEY = "hive-theme";

const browserStorage = () => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

export function loadTheme(storage = browserStorage()) {
  try {
    const saved = storage?.getItem(KEY);
    return THEMES.includes(saved) ? saved : "auto";
  } catch {
    return "auto";
  }
}

export function saveTheme(theme, storage = browserStorage()) {
  if (!THEMES.includes(theme)) return;
  try {
    storage?.setItem(KEY, theme);
  } catch {
    // Not saved; the choice still applies until the app is closed.
  }
}

export function applyTheme(theme, root = globalThis.document?.documentElement) {
  if (!root) return;
  if (theme === "light" || theme === "dark")
    root.setAttribute("data-theme", theme);
  else root.removeAttribute("data-theme");
}
