import { describe, expect, it } from "vitest";
import { readingLine, stageAt, successor } from "./reading";

describe("readingLine", () => {
  it("runs from the top of the page to the bottom", () => {
    expect(readingLine(0, 500, 2000)).toBe(0);
    expect(readingLine(750, 500, 2000)).toBe(1000);
    expect(readingLine(1500, 500, 2000)).toBe(2000);
  });
  it("clamps overscroll", () => {
    expect(readingLine(-40, 500, 2000)).toBe(-40);
    expect(readingLine(1540, 500, 2000)).toBe(2040);
  });
  it("is undefined when the page does not scroll", () => {
    expect(readingLine(0, 500, 500)).toBeUndefined();
  });
});

describe("stageAt", () => {
  it("picks the last stage that starts above the line", () => {
    expect(stageAt(0, [80, 400, 900])).toBe(0);
    expect(stageAt(400, [80, 400, 900])).toBe(1);
    expect(stageAt(5000, [80, 400, 900])).toBe(2);
    expect(stageAt(0, [])).toBeUndefined();
  });
});

describe("successor", () => {
  it("is the stage that takes the place of the one that left", () => {
    expect(successor("b", ["a", "b", "c"], ["a", "c"])).toBe("c");
    expect(successor("b", ["a", "b", "c"], ["a", "b+", "c"])).toBe("b+");
    expect(successor("c", ["a", "b", "c"], ["a", "b"])).toBe("b");
  });
  it("is undefined when nothing is left or the stage was not listed", () => {
    expect(successor("a", ["a"], [])).toBeUndefined();
    expect(successor("z", ["a"], ["a"])).toBeUndefined();
  });
});
