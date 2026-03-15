interface ModeSelectorProps {
  value: string;
  onChange: (mode: string) => void;
}

const modes = [
  { value: 'single', label: '1 winkel' },
  { value: 'multi_2', label: 'Max 2 winkels' },
  { value: 'multi_3', label: 'Max 3 winkels' },
  { value: 'selected', label: 'Op mijn route' },
];

export default function ModeSelector({ value, onChange }: ModeSelectorProps) {
  return (
    <div className="mode-selector">
      {modes.map((mode) => (
        <div key={mode.value} className="mode-option">
          <input
            type="radio"
            id={`mode-${mode.value}`}
            name="optimize-mode"
            value={mode.value}
            checked={value === mode.value}
            onChange={() => onChange(mode.value)}
          />
          <label htmlFor={`mode-${mode.value}`}>{mode.label}</label>
        </div>
      ))}
    </div>
  );
}
