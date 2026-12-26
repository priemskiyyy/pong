// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { openPhone } from "src/laws/phone.fixture";
import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("a server that never answers is a failure after half a minute, and not a spinner forever", async () => {
  vi.useFakeTimers();

  const { useInbox, line } = openPhone();

  line.carry = () => new Promise(() => {});

  const { result } = renderHook(() => useInbox());

  await act(() => vi.advanceTimersByTimeAsync(29_000));
  expect(result.current).toEqual({ status: "loading" });
  await act(() => vi.advanceTimersByTimeAsync(2_000));

  expect(result.current).toMatchObject({
    status: "failed",
    error: new Error(
      "https://acme.example/pong has not answered within 30 seconds",
    ),
  });
});

test("StrictMode mounts everything twice, and it still asks once", async () => {
  const { useInbox, asked } = openPhone();

  renderHook(() => useInbox(), { wrapper: StrictMode });
  await act(async () => {
    await Promise.resolve();
  });

  expect(asked).toHaveLength(1);
});
