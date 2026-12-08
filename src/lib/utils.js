export const DAY_KINDS = ['training', 'rest', 'optional'];

const FALLBACK_TARGETS = {
  training: { cal: 2500, p: 170, c: 220, f: 65 },
  rest: { cal: 2200, p: 170, c: 150, f: 70 },
  optional: { cal: 2400, p: 170, c: 180, f: 70 },
};

// Day type is set manually per date. If it hasn't been set, infer it from the
// logged workout (a non-rest workout means training); otherwise it's a rest day.
export function dayKindFor(state, dateKey) {
  const set = state?.dayTypes?.[dateKey];
  if (DAY_KINDS.includes(set)) return set;
  const w = state?.workouts?.[dateKey];
  if (w && w.type !== 'Rest' && (w.duration || 0) > 0) return 'training';
  return 'rest';
}

export function isDayKindSet(state, dateKey) {
  return DAY_KINDS.includes(state?.dayTypes?.[dateKey]);
}

export function targetForState(state, dateKey) {
  const kind = dayKindFor(state, dateKey);
  return state?.macroTargets?.[kind] || FALLBACK_TARGETS[kind];
}

export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dateFromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function lastNDays(n, ref = new Date()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(ref);
    d.setDate(d.getDate() - i);
    out.push(d);
  }
  return out;
}

export const DOW_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function sumMacros(entries = []) {
  return entries.reduce(
    (acc, e) => ({
      cal: acc.cal + (Number(e.cal) || 0),
      p: acc.p + (Number(e.p) || 0),
      c: acc.c + (Number(e.c) || 0),
      f: acc.f + (Number(e.f) || 0),
    }),
    { cal: 0, p: 0, c: 0, f: 0 }
  );
}

export function clampPct(v) {
  if (!isFinite(v) || v < 0) return 0;
  if (v > 100) return 100;
  return v;
}
