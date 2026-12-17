import { describe, it, expect } from "vitest";
import { editDistance, closestMatch } from "./suggest.js";

describe("editDistance", () => {
  it("counts the changes needed to turn one word into another", () => {
    expect(editDistance("pollnation", "pollination")).toBe(1);
    expect(editDistance("homehive", "home hive")).toBe(1);
    expect(editDistance("wmd", "wnd")).toBe(1);
    expect(editDistance("same", "same")).toBe(0);
    expect(editDistance("", "abc")).toBe(3);
  });
});

describe("closestMatch", () => {
  const groups = ["Pollination", "Home hive", "Hive host", "Early sites"];

  it("finds the name you probably meant", () => {
    expect(closestMatch("Pollnation", groups)).toBe("Pollination");
    expect(closestMatch("Homehive", groups)).toBe("Home hive");
    expect(closestMatch("hive hots", groups)).toBe("Hive host");
  });

  it("ignores capitals and spaces around the word", () => {
    expect(closestMatch("  pollnation ", groups)).toBe("Pollination");
  });

  it("says nothing when it is already exactly right, in any capitals", () => {
    expect(closestMatch("Pollination", groups)).toBeNull();
    expect(closestMatch("pollination", groups)).toBeNull();
    expect(closestMatch(" HOME HIVE ", groups)).toBeNull();
  });

  it("says nothing for a brand-new name that is not close to anything", () => {
    expect(closestMatch("Orchard", groups)).toBeNull();
    expect(closestMatch("Late sites", groups)).toBeNull();
  });

  it("says nothing for an empty box or a very short one", () => {
    expect(closestMatch("", groups)).toBeNull();
    expect(closestMatch("  ", groups)).toBeNull();
    expect(closestMatch("P", ["Pa"])).toBeNull();
  });

  it("does not suggest one number for another, such as 12 for 1", () => {
    expect(closestMatch("12", ["1", "2", "11"])).toBeNull();
    expect(closestMatch("101", ["100", "102"])).toBeNull();
  });

  it("picks the closest of several", () => {
    expect(closestMatch("Wnnd", ["Wnd", "Woodlau", "Wind"])).toBe("Wnd");
  });

  it("handles no options", () => {
    expect(closestMatch("Pollnation", [])).toBeNull();
    expect(closestMatch("Pollnation", undefined)).toBeNull();
  });
});
