export const requestStatuses = [
  "pending",
  "assigned",
  "accepted",
  "on_the_way",
  "arrived",
  "picked_up",
  "awaiting_payment",
  "completed",
  "cancelled"
] as const;

export type RequestStatus = (typeof requestStatuses)[number];

export const requestStatusLabels: Record<RequestStatus, string> = {
  pending: "Pending",
  assigned: "Assigned",
  accepted: "Accepted",
  on_the_way: "On the way",
  arrived: "Arrived",
  picked_up: "Picked up",
  awaiting_payment: "Awaiting payment",
  completed: "Completed",
  cancelled: "Cancelled"
};

export const allowedRequestTransitions: Record<RequestStatus, RequestStatus[]> = {
  pending: ["assigned", "cancelled"],
  assigned: ["accepted", "cancelled"],
  accepted: ["on_the_way", "cancelled"],
  on_the_way: ["arrived", "cancelled"],
  arrived: ["picked_up", "cancelled"],
  picked_up: ["awaiting_payment"],
  awaiting_payment: ["completed"],
  completed: [],
  cancelled: []
};

/** Statuses in which a request belongs to a collector's current jobs. */
export const activeJobStatuses = [
  "assigned",
  "accepted",
  "on_the_way",
  "arrived",
  "picked_up",
  "awaiting_payment"
] as const satisfies readonly RequestStatus[];

/** Statuses in which the assigned collector can hand a pickup back to the feed. */
export const releasableStatuses = [
  "assigned",
  "accepted",
  "on_the_way",
  "arrived"
] as const satisfies readonly RequestStatus[];

/** The cancel reason the database sets when a collector arrives and nobody is there. */
export const NO_SHOW_REASON = "Nobody was at the pickup point";

export function isMissedPickup(request: { status: RequestStatus; cancel_reason?: string | null }) {
  return request.status === "cancelled" && request.cancel_reason === NO_SHOW_REASON;
}

/** How long a collector waits after arriving before they can mark a pickup missed (mark_no_show checks it too). */
export const NO_SHOW_WAIT_MINUTES = 5;

/** Seconds left before a pickup that arrived at `arrivedAt` can be marked missed; 0 once the wait is over. */
export function noShowSecondsLeft(arrivedAt: string | null | undefined, now = Date.now()) {
  if (!arrivedAt) return NO_SHOW_WAIT_MINUTES * 60;
  const readyAt = new Date(arrivedAt).getTime() + NO_SHOW_WAIT_MINUTES * 60_000;
  return Math.max(0, Math.ceil((readyAt - now) / 1000));
}

export function canTransitionRequest(from: RequestStatus, to: RequestStatus) {
  return allowedRequestTransitions[from].includes(to);
}

const progressOrder: readonly RequestStatus[] = [
  "pending",
  "assigned",
  "accepted",
  "on_the_way",
  "arrived",
  "picked_up",
  "awaiting_payment",
  "completed"
];

/** How far along a pickup is, 0–1, for progress bars. Cancelled is 0. */
export function requestProgress(status: RequestStatus): number {
  const index = progressOrder.indexOf(status);
  return index < 0 ? 0 : (index + 1) / progressOrder.length;
}
