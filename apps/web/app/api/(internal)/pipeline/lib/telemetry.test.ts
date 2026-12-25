import { afterEach, describe, expect, test, vi } from "vitest";
import { sendTelemetryEvents } from "./telemetry";

describe("sendTelemetryEvents", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("sends nothing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await sendTelemetryEvents();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
