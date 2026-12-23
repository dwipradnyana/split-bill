/** Tells the server a bill was started: an empty request, nothing about the bill. */
export function reportBillStarted(): void {
  // Offline or failed: the bill is simply not counted.
  void fetch("/api/bill-started", { method: "POST", keepalive: true }).catch(
    () => undefined,
  );
}
