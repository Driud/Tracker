import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CategoryBarPoint, MarksLostPoint, TrendPoint } from '@/lib/analytics';

const PART_COLORS = ['#111111', '#4A4A4A', '#737373', '#9A9A9A', '#C2C2C2'];

export function Sparkline({
  values,
}: {
  values: number[];
  color?: string;
}) {
  if (values.length === 0) {
    return (
      <div className="h-9 flex items-center text-[11.5px] text-[var(--text-tertiary)]">
        No results yet
      </div>
    );
  }
  const stroke = 'var(--text)';
  if (values.length === 1) {
    return (
      <div className="h-9 flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
        <span className="w-2.5 h-2.5 rounded-full bg-[var(--text)]" />
        <span>1 result</span>
      </div>
    );
  }
  const data = values.map((v, i) => ({ i, v }));
  return (
    <div className="h-9 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <YAxis domain={[0, 100]} hide />
          <Line
            type="monotone"
            dataKey="v"
            stroke={stroke}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendChart({
  points,
  partLabels,
  targetPct,
}: {
  points: TrendPoint[];
  partLabels: string[];
  targetPct?: number | null;
}) {
  if (points.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-[13px] text-[var(--text-tertiary)] border border-dashed border-[var(--divider)] rounded-[6px]">
        No scored assessments yet
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 16, left: -16, bottom: 4 }}>
          <CartesianGrid stroke="var(--divider)" strokeDasharray="3 3" />
          <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--divider)',
              borderRadius: 6,
              fontSize: 12,
              color: 'var(--text)',
            }}
          />
          {targetPct !== null && targetPct !== undefined && (
            <ReferenceLine
              y={targetPct}
              stroke="var(--success)"
              strokeDasharray="4 4"
              label={{
                value: `Target ${targetPct.toFixed(0)}%`,
                position: 'insideTopRight',
                fill: 'var(--success)',
                fontSize: 11,
              }}
            />
          )}
          {partLabels.length > 1 &&
            partLabels.map((lbl, idx) => (
              <Line
                key={lbl}
                type="monotone"
                dataKey={`parts.${lbl}`}
                name={lbl}
                stroke={PART_COLORS[idx % PART_COLORS.length]}
                strokeWidth={1.5}
                strokeOpacity={0.65}
                dot={{ r: 2.5 }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          <Line
            type="monotone"
            dataKey="pct"
            name="Total %"
            stroke="var(--text)"
            strokeWidth={2.2}
            dot={{ r: 3.5, fill: 'var(--text)' }}
            isAnimationActive={false}
          />
          {points.length >= 2 && (
            <Line
              type="monotone"
              dataKey="rollingAvg"
              name="Rolling avg"
              stroke="var(--text-secondary)"
              strokeWidth={1.8}
              strokeDasharray="5 3"
              dot={false}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarByCategoryChart({
  data,
  emptyLabel,
}: {
  data: CategoryBarPoint[];
  emptyLabel: string;
}) {
  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-[13px] text-[var(--text-tertiary)] border border-dashed border-[var(--divider)] rounded-[6px]">
        {emptyLabel}
      </div>
    );
  }
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
          <CartesianGrid stroke="var(--divider)" strokeDasharray="3 3" />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--divider)',
              borderRadius: 6,
              fontSize: 12,
              color: 'var(--text)',
            }}
            formatter={(value: number, _name, props) => [
              `${value.toFixed(1)}% (${props.payload.count} papers)`,
              'Average',
            ]}
          />
          <Bar dataKey="avgPct" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((_entry, idx) => (
              <Cell key={idx} fill={PART_COLORS[idx % PART_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MarksLostChart({ data }: { data: MarksLostPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-[13px] text-[var(--text-tertiary)] border border-dashed border-[var(--divider)] rounded-[6px]">
        No scored assessments yet
      </div>
    );
  }
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
          <CartesianGrid stroke="var(--divider)" strokeDasharray="3 3" />
          <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
          <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--divider)',
              borderRadius: 6,
              fontSize: 12,
              color: 'var(--text)',
            }}
          />
          <Bar
            dataKey="marksLost"
            name="Marks lost"
            fill="var(--text)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="loggedMarksLost"
            name="Logged in error cards"
            fill="var(--text-secondary)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
