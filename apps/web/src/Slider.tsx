/** How long the tree takes to follow a slider: short enough to keep up with a finger. */
export const FOLLOW_MS = 250;

interface SliderProps {
  label: string;
  min: number;
  max: number;
  value: number;
  detail: string;
  kind?: "weight";
  onChange: (value: number) => void;
}

export function Slider({ label, min, max, value, detail, kind, onChange }: SliderProps) {
  return (
    <label className="measure">
      <span>{label}</span>
      <span>{detail}</span>
      <input type="range" className={kind} aria-label={label} aria-valuetext={detail} min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
