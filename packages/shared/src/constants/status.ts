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

export function canTransitionRequest(from: RequestStatus, to: RequestStatus) {
  return allowedRequestTransitions[from].includes(to);
}
