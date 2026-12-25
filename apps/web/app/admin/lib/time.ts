const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const formatLastLogin = (date: Date | null | undefined): string => {
  if (!date) return "Never";
  const age = Date.now() - date.getTime();

  if (age > 30 * DAY) return date.toLocaleDateString();
  if (age >= DAY) return `${Math.floor(age / DAY)}d ago`;
  if (age >= HOUR) return `${Math.floor(age / HOUR)}h ago`;
  if (age >= MINUTE) return `${Math.floor(age / MINUTE)}m ago`;
  return "Just now";
};
