import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { applyTheme, loadTheme } from "./utils/theme.js";

// Light or dark, as chosen: set before anything is drawn so the page doesn't flash.
applyTheme(loadTheme());

// Offline support: only in production builds, so the dev server's hot
// reload isn't fought by a caching service worker.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .catch((err) => console.warn("Service worker not registered:", err));
  });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
