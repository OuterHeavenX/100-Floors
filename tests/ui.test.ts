// @vitest-environment happy-dom
import { beforeAll, describe, expect, it, vi } from "vitest";

const click = (action: string) => {
  const element = document.querySelector<HTMLElement>(`[data-act="${action}"]`);
  expect(element, `missing ${action} control`).not.toBeNull();
  element!.click();
};

describe("battle UI", () => {
  beforeAll(async () => {
    document.body.innerHTML = '<div id="app"></div>';
    localStorage.clear();
    globalThis.alert = vi.fn();
    await import("../src/main");
  });

  it("allows two consecutive Attack commands", () => {
    click("new");
    click("town");
    click("tower");
    click("fight");
    expect(
      document.querySelector('[role="img"][aria-label="Kael"]'),
    ).not.toBeNull();
    expect(document.querySelector('[aria-live="polite"]')).not.toBeNull();
    const enemyMeter = () =>
      document.querySelectorAll<HTMLMeterElement>("meter")[1];
    const initial = Number(enemyMeter().getAttribute("value"));
    click("attack");
    expect(globalThis.alert).not.toHaveBeenCalled();
    const afterFirst = Number(enemyMeter().getAttribute("value"));
    expect(afterFirst).toBeLessThan(initial);
    click("attack");
    expect(globalThis.alert).not.toHaveBeenCalled();
    const battleStillOpen = document.querySelector('[data-act="attack"]');
    const victoryShown = document.body.textContent?.includes("FLOOR CLEARED");
    expect(battleStillOpen || victoryShown).toBeTruthy();
    if (battleStillOpen)
      expect(Number(enemyMeter().getAttribute("value"))).toBeLessThan(
        afterFirst,
      );
  });
});
