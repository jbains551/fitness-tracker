import { useMemo, useState } from 'react';
import { useUser } from '@clerk/clerk-react';
import { dayKindFor, isDayKindSet, targetForState, todayKey, sumMacros, clampPct } from '../lib/utils.js';
import { useWeather } from '../lib/weather.js';
import BodyChart from '../components/BodyChart.jsx';
import MacroChart from '../components/MacroChart.jsx';
import RangeSelector from '../components/RangeSelector.jsx';
import MacroGoalsSheet from '../components/MacroGoalsSheet.jsx';
import { DEFAULT_MACRO_TARGETS } from '../lib/store.js';

export default function Dashboard({ store, now }) {
  const key = todayKey(now);
  const target = targetForState(store.state, key);
  const kind = dayKindFor(store.state, key);
  const kindSet = isDayKindSet(store.state, key);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const usingDefaultGoals =
    !store.state.macroTargetsSet &&
    JSON.stringify(store.state.macroTargets) === JSON.stringify(DEFAULT_MACRO_TARGETS);
  const { user } = useUser();
  const weather = useWeather();

  const displayName =
    user?.firstName ||
    user?.fullName?.split(' ')?.[0] ||
    user?.username ||
    user?.primaryEmailAddress?.emailAddress?.split('@')?.[0] ||
    'there';

  const entries = store.state.foods[key] || [];
  const totals = useMemo(() => sumMacros(entries), [entries]);
  const workout = store.state.workouts[key];

  const body = store.state.body;
  const weightUnit = body.settings.weightUnit;
  const trendDays = body.settings.trendDays || 30;
  const latestEntry = useMemo(() => {
    const dates = Object.keys(body.measurements).sort();
    if (dates.length === 0) return null;
    const last = dates[dates.length - 1];
    return { date: last, m: body.measurements[last] };
  }, [body.measurements]);
  const goalNum = (v) => {
    if (v === '' || v == null) return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  return (
    <div className="space-y-4">
      <MacroGoalsSheet open={goalsOpen} onClose={() => setGoalsOpen(false)} store={store} />

      <section>
        <h1 className="text-2xl font-semibold tracking-tight">
          Hello, {displayName}
        </h1>
        {weather.tempF != null && (
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
            {weather.tempF}°F
            {weather.condition ? ` · ${weather.condition}` : ''}
            {weather.city ? ` · ${weather.city}` : ''}
          </p>
        )}
      </section>

      {usingDefaultGoals && (
        <button
          type="button"
          onClick={() => setGoalsOpen(true)}
          className="w-full text-left rounded-2xl p-4 bg-emerald-50 dark:bg-emerald-950/40 ring-1 ring-emerald-200 dark:ring-emerald-900"
        >
          <p className="font-semibold text-emerald-800 dark:text-emerald-200">Set your macro goals</p>
          <p className="text-xs text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
            You're on starter targets. Tap to set calories, protein, carbs and fat for training, rest and optional days.
          </p>
        </button>
      )}

      <DayTypePicker kind={kind} isSet={kindSet} onChange={(k) => store.setDayType(key, k)} />

      <section className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 shadow-sm">
        <div className="flex items-baseline justify-between mb-3 gap-3">
          <h2 className="font-semibold">Macros</h2>
          <button
            onClick={() => setGoalsOpen(true)}
            className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            Edit
          </button>
        </div>
        <div className="space-y-3">
          <MacroBar label="Calories" value={totals.cal} target={target.cal} unit="" color="emerald" />
          <MacroBar label="Protein" value={totals.p} target={target.p} unit="g" color="sky" />
          <MacroBar label="Carbs" value={totals.c} target={target.c} unit="g" color="amber" />
          <MacroBar label="Fat" value={totals.f} target={target.f} unit="g" color="rose" />
        </div>

        <div className="mt-5 pt-4 border-t border-neutral-100 dark:border-neutral-800 space-y-4">
          <p className="text-xs uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
            {trendDays}-day trend
          </p>
          <MacroTrend label="Calories" state={store.state} metric="cal" color="emerald" unit="" days={trendDays} now={now} />
          <MacroTrend label="Protein" state={store.state} metric="p" color="sky" unit="g" days={trendDays} now={now} />
          <MacroTrend label="Carbs" state={store.state} metric="c" color="amber" unit="g" days={trendDays} now={now} />
          <MacroTrend label="Fat" state={store.state} metric="f" color="rose" unit="g" days={trendDays} now={now} />
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            dashed line = daily goal (varies by day type)
          </p>
        </div>
      </section>

      <StatCard
        title="Workout"
        value={workout ? workout.type : '—'}
        sub={workout ? `${workout.duration || 0} min · RPE ${workout.effort || '?'}` : 'Not logged'}
        good={!!workout}
      />

      <section className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 shadow-sm">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-semibold">Body</h2>
          {latestEntry && (
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              last logged {formatRelativeDate(latestEntry.date, key)}
            </span>
          )}
        </div>
        {latestEntry ? (
          <>
            <div className="grid grid-cols-4 gap-2 mb-4">
              <BodyMetricCell label="Weight" value={latestEntry.m.weight} goal={goalNum(body.goals.weight)} unit={weightUnit} />
              <BodyMetricCell label="Body Fat" value={latestEntry.m.bodyFat} goal={goalNum(body.goals.bodyFat)} unit="%" />
              <BodyMetricCell label="Water" value={latestEntry.m.water} goal={goalNum(body.goals.water)} unit="%" higherIsBetter />
              <BodyMetricCell label="Visceral" value={latestEntry.m.visceral} goal={goalNum(body.goals.visceral)} unit="%" />
            </div>

            <div className="space-y-4">
              <TrendBlock
                label="Weight"
                measurements={body.measurements}
                goal={goalNum(body.goals.weight)}
                metric="weight"
                color="emerald"
                unit={weightUnit}
                now={now}
                days={trendDays}
              />
              <TrendBlock
                label="Body Fat"
                measurements={body.measurements}
                goal={goalNum(body.goals.bodyFat)}
                metric="bodyFat"
                color="rose"
                unit="%"
                now={now}
                days={trendDays}
              />
              <TrendBlock
                label="Water"
                measurements={body.measurements}
                goal={goalNum(body.goals.water)}
                metric="water"
                color="sky"
                unit="%"
                now={now}
                days={trendDays}
              />
              <TrendBlock
                label="Visceral Fat"
                measurements={body.measurements}
                goal={goalNum(body.goals.visceral)}
                metric="visceral"
                color="amber"
                unit="%"
                now={now}
                days={trendDays}
              />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">dashed line = goal</span>
              <RangeSelector value={trendDays} onChange={store.setTrendDays} />
            </div>
          </>
        ) : (
          <p className="text-sm text-neutral-500 dark:text-neutral-400 py-2">
            No measurements yet — tap Body below to add your first.
          </p>
        )}
      </section>

      <section className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 shadow-sm">
        <div className="flex items-baseline justify-between mb-2">
          <h2 className="font-semibold">Today's food</h2>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">{entries.length} entries</span>
        </div>
        {entries.length === 0 ? (
          <p className="text-sm text-neutral-500 dark:text-neutral-400 py-2">Nothing logged yet — tap Food below to get started.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {entries.slice(-5).reverse().map((e) => (
              <li key={e.id} className="py-2 flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{e.name}</p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 capitalize">{e.meal}</p>
                </div>
                <div className="text-right text-xs text-neutral-600 dark:text-neutral-300 shrink-0 ml-3">
                  <div className="font-medium text-neutral-900 dark:text-neutral-100">{e.cal} cal</div>
                  <div>{e.p}P · {e.c}C · {e.f}F</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function DayTypePicker({ kind, isSet, onChange }) {
  const options = [
    { kind: 'training', label: 'Training', active: 'bg-emerald-600 text-white border-emerald-600' },
    { kind: 'rest', label: 'Rest', active: 'bg-sky-600 text-white border-sky-600' },
    { kind: 'optional', label: 'Optional', active: 'bg-amber-500 text-white border-amber-500' },
  ];
  return (
    <section>
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="text-xs uppercase tracking-wide text-neutral-500 dark:text-neutral-400">Today is a</span>
        {!isSet && (
          <span className="text-[11px] text-neutral-400 dark:text-neutral-500">auto — tap to set</span>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {options.map((o) => (
          <button
            key={o.kind}
            type="button"
            onClick={() => onChange(isSet && kind === o.kind ? null : o.kind)}
            className={
              'py-2 rounded-lg text-sm font-medium transition active:scale-95 border ' +
              (kind === o.kind
                ? o.active + (isSet ? '' : ' opacity-60')
                : 'bg-neutral-50 dark:bg-neutral-800/60 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200')
            }
          >
            {o.label} day
          </button>
        ))}
      </div>
    </section>
  );
}

const COLOR_MAP = {
  emerald: { bar: 'bg-emerald-500', track: 'bg-emerald-500/10' },
  sky: { bar: 'bg-sky-500', track: 'bg-sky-500/10' },
  amber: { bar: 'bg-amber-500', track: 'bg-amber-500/10' },
  rose: { bar: 'bg-rose-500', track: 'bg-rose-500/10' },
};

function MacroBar({ label, value, target, unit, color }) {
  const pct = clampPct((value / target) * 100);
  const remaining = target - value;
  const { bar, track } = COLOR_MAP[color];
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-neutral-500 dark:text-neutral-400">
          {Math.round(value)}{unit} / {target}{unit}
          <span className="ml-1.5 text-neutral-400 dark:text-neutral-500">
            {remaining > 0 ? `· ${Math.round(remaining)}${unit} left` : `· +${Math.abs(Math.round(remaining))}${unit} over`}
          </span>
        </span>
      </div>
      <div className={`h-2.5 rounded-full overflow-hidden ${track}`}>
        <div
          className={`h-full ${bar} transition-[width] duration-500 ease-out`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function StatCard({ title, value, sub, good }) {
  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-neutral-500 dark:text-neutral-400">{title}</p>
      <p className={`mt-1 text-xl font-semibold ${good ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>{value}</p>
      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{sub}</p>
    </div>
  );
}

function TrendBlock({ label, measurements, goal, metric, color, unit, now, days }) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-xs uppercase tracking-wide text-neutral-500 dark:text-neutral-400">{label}</span>
      </div>
      <BodyChart
        measurements={measurements}
        goal={goal}
        metric={metric}
        color={color}
        unit={unit}
        days={days}
        now={now}
        height={90}
      />
    </div>
  );
}

function MacroTrend({ label, state, metric, color, unit, days, now }) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-xs uppercase tracking-wide text-neutral-500 dark:text-neutral-400">{label}</span>
      </div>
      <MacroChart
        state={state}
        metric={metric}
        color={color}
        unit={unit}
        days={days}
        now={now}
        height={90}
      />
    </div>
  );
}

function BodyMetricCell({ label, value, goal, unit, higherIsBetter }) {
  let toneClass = '';
  if (value != null && goal != null) {
    const onTarget = higherIsBetter ? value >= goal : value <= goal;
    toneClass = onTarget
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-amber-600 dark:text-amber-400';
  }
  return (
    <div className="text-center">
      <p className="text-[10px] uppercase tracking-wide text-neutral-500 dark:text-neutral-400">{label}</p>
      <p className={`mt-0.5 font-semibold tabular-nums ${toneClass}`}>
        {value != null ? <>{value}<span className="text-[10px] font-normal text-neutral-500 dark:text-neutral-400 ml-0.5">{unit}</span></> : <span className="text-neutral-300 dark:text-neutral-600">—</span>}
      </p>
      <p className="text-[10px] text-neutral-400 dark:text-neutral-500 tabular-nums">
        {goal != null ? `goal ${goal}${unit}` : 'no goal'}
      </p>
    </div>
  );
}

function formatRelativeDate(dateKey, todayK) {
  if (dateKey === todayK) return 'today';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const [ty, tm, td] = todayK.split('-').map(Number);
  const today = new Date(ty, tm - 1, td);
  const days = Math.round((today - dt) / 86400000);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days}d ago`;
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
