import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { compareMergeResult, compareThreeTexts, ThreePaneDiff } from "../ThreePaneDiff";

const lines = (...l: string[]) => l.map((x) => `${x}\n`).join("");

// The merged file in the middle; the first parent changed d, f and added x, the second dropped b and changed d.
const FIRST = lines("a", "b", "c", "d1", "e", "F", "g", "h", "x", "i");
const MERGED = lines("a", "b", "c", "d", "e", "f", "g", "h", "i");
const SECOND = lines("a", "c", "d2", "e", "f", "g", "h", "i");
const LABELS = ["first parent", "merge", "second parent"] as const;

afterEach(cleanup);

/** Each pane's painted lines (`text:type`) and points (`point:type`), top to bottom. */
function painted(pane: Element): string[] {
  return [...pane.querySelectorAll(".cm-line, .cm-merge-point")].flatMap((el) => {
    const type = el.className.match(/cm-merge(?:Line|-point)-(inserted|deleted|modified|conflict)/)?.[1];
    if (!type) return [];
    return [el.classList.contains("cm-merge-point") ? `point:${type}` : `${el.textContent}:${type}`];
  });
}

async function mount(model: ReturnType<typeof compareThreeTexts>) {
  const { container } = render(<ThreePaneDiff path="/p/a.txt" labels={LABELS} model={model} />);
  await waitFor(() => expect(container.querySelectorAll(".cm-editor")).toHaveLength(3));
  return container;
}

describe("three-pane diff of a merge commit", () => {
  // IDEA's SimpleThreesideDiffViewer with MERGE_RESULT colours: one type per change in every pane,
  // what the merged file has more than a parent inserted, what it lacks deleted.
  it("paints each change in its three-way type in the three panes", async () => {
    const container = await mount(compareMergeResult([FIRST, MERGED, SECOND]));
    const [first, merged, second] = [...container.querySelectorAll(".cm-editor")];
    expect(painted(merged!)).toEqual(["b:inserted", "d:conflict", "f:modified", "point:deleted"]);
    expect(painted(first!)).toEqual(["d1:conflict", "F:modified", "x:deleted"]);
    expect(painted(second!)).toEqual(["point:inserted", "d2:conflict"]);
  });

  it("puts a divider for the bands between each pair of panes, and the first pane's line numbers beside it", async () => {
    const container = await mount(compareMergeResult([FIRST, MERGED, SECOND]));
    const panes = container.querySelector(".cm-editor")!.parentElement!.parentElement!;
    const kinds = [...panes.children].map((el) => (el.querySelector(".cm-editor") ? "pane" : "divider"));
    expect(kinds).toEqual(["pane", "divider", "pane", "divider", "pane"]);
    expect(panes.querySelector(".cm-editor .cm-gutters-after .cm-lineNumbers")).not.toBeNull();
  });

  // The staging diff (HEAD | index | local) keeps its pairwise colours and has no bands.
  it("leaves the other three-pane diffs as they were", async () => {
    const container = await mount(compareThreeTexts([FIRST, MERGED, SECOND]));
    const panes = container.querySelector(".cm-editor")!.parentElement!.parentElement!;
    expect(panes.children).toHaveLength(3);
    expect(container.querySelector(".cm-mergeLine, .cm-merge-point")).toBeNull();
    expect(container.querySelectorAll(".cm-diffLine-modified").length).toBeGreaterThan(0);
  });
});
