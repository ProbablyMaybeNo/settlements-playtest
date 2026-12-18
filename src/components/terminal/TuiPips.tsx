type Props = {
  label: string;
  value: number;
  max: number;
  rating?: boolean;
  onChange: (value: number) => void;
};

export function TuiPips({ label, value, max, rating, onChange }: Props) {
  return (
    <span className="tui-pips" role="group" aria-label={label}>
      {Array.from({ length: max }, (_, index) => {
        const n = index + 1;
        const filled = n <= value;
        return (
          <button
            key={n}
            type="button"
            className="tui-pip-btn"
            aria-label={rating ? String(n) : (filled ? "Decrease " : "Increase ") + label}
            data-filled={filled}
            aria-pressed={rating ? n === value : filled}
            onClick={() => onChange(rating ? n : value + (filled ? -1 : 1))}
          >
            {rating ? `[${n}]` : filled ? "█" : "░"}
          </button>
        );
      })}
      {!rating && (
        <span className="tui-num">
          {value}/{max}
        </span>
      )}
    </span>
  );
}
