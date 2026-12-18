type Props = {
  label: React.ReactNode;
  value: number;
  max: number;
  display?: string;
  tone?: "sage" | "steel" | "amber" | "coral";
};

export function TuiMeter({ label, value, max, display, tone = "sage" }: Props) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (100 * value) / max)) : 0;
  return (
    <div className="tui-meter">
      <span>{label}</span>
      <div className="tui-meter-track" aria-hidden="true">
        <div
          className="tui-meter-fill"
          style={{ width: percent + "%", background: `var(--st-accent-${tone})` }}
        />
      </div>
      <span className="tui-num">{display ?? value}</span>
    </div>
  );
}
