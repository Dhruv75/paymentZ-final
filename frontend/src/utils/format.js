const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

export const formatINR = (amount) => inr.format(amount ?? 0);

export const formatDate = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export const initials = (u) =>
  `${u?.firstname?.[0] ?? ""}${u?.lastname?.[0] ?? ""}`.toUpperCase() || "?";

/** RFC4122-ish idempotency key for money-moving requests. */
export const newIdempotencyKey = () =>
  crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
