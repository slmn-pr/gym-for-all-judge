import { StatusBadge } from "@repo/ui";
import type { HealthResponse } from "@repo/contracts";

export function App() {
  const health: HealthResponse = {
    status: "ok",
    timestamp: "API health is available",
  };

  return (
    <main>
      <h1>Gym for All Judge</h1>
      <StatusBadge>{health.status}</StatusBadge>
    </main>
  );
}
