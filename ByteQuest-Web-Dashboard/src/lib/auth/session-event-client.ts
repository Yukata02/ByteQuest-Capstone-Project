/** Best-effort sign-in/sign-out audit from the dashboard; never blocks authentication. */
export async function recordSessionEvent(event: "login" | "logout") {
  try {
    await fetch("/api/auth/session-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, client: "web" }),
      keepalive: true,
      signal: AbortSignal.timeout(4_000),
    });
  } catch {
    // Audit delivery is best effort from the browser.
  }
}
