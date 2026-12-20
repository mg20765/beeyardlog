import { describe, it, expect } from "vitest";
import { THEMES, loadTheme, saveTheme, applyTheme } from "./theme.js";

// A tiny stand-in for localStorage, so these run without a browser.
const fakeStorage = (start = {}) => {
  const data = { ...start };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
  };
};

// A tiny stand-in for the page's top element.
const fakeRoot = () => {
  const attrs = {};
  return {
    attrs,
    setAttribute: (k, v) => {
      attrs[k] = v;
    },
    removeAttribute: (k) => {
      delete attrs[k];
    },
  };
};

describe("the choices", () => {
  it("are match my phone, light and dark", () => {
    expect(THEMES).toEqual(["auto", "light", "dark"]);
  });
});

describe("loadTheme", () => {
  it("matches the phone when nothing has been chosen", () => {
    expect(loadTheme(fakeStorage())).toBe("auto");
  });

  it("returns a saved choice", () => {
    expect(loadTheme(fakeStorage({ "hive-theme": "dark" }))).toBe("dark");
    expect(loadTheme(fakeStorage({ "hive-theme": "light" }))).toBe("light");
    expect(loadTheme(fakeStorage({ "hive-theme": "auto" }))).toBe("auto");
  });

  it("ignores anything that is not one of the choices", () => {
    expect(loadTheme(fakeStorage({ "hive-theme": "purple" }))).toBe("auto");
    expect(loadTheme(fakeStorage({ "hive-theme": "" }))).toBe("auto");
  });

  it("falls back to matching the phone when storage is blocked", () => {
    const blocked = {
      getItem() {
        throw new Error("blocked");
      },
    };
    expect(loadTheme(blocked)).toBe("auto");
  });
});

describe("saveTheme", () => {
  it("remembers the choice", () => {
    const store = fakeStorage();
    saveTheme("dark", store);
    expect(loadTheme(store)).toBe("dark");
    saveTheme("auto", store);
    expect(loadTheme(store)).toBe("auto");
  });

  it("does not save something that is not a choice", () => {
    const store = fakeStorage();
    saveTheme("purple", store);
    expect(loadTheme(store)).toBe("auto");
  });

  it("does not break when storage is blocked", () => {
    const blocked = {
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(() => saveTheme("dark", blocked)).not.toThrow();
  });
});

describe("applyTheme", () => {
  it("marks the page light or dark when you have chosen", () => {
    const root = fakeRoot();
    applyTheme("dark", root);
    expect(root.attrs["data-theme"]).toBe("dark");
    applyTheme("light", root);
    expect(root.attrs["data-theme"]).toBe("light");
  });

  it("leaves the page unmarked to follow the phone", () => {
    const root = fakeRoot();
    applyTheme("dark", root);
    applyTheme("auto", root);
    expect("data-theme" in root.attrs).toBe(false);
  });

  it("treats an unknown choice as following the phone", () => {
    const root = fakeRoot();
    applyTheme("dark", root);
    applyTheme("purple", root);
    expect("data-theme" in root.attrs).toBe(false);
  });
});
