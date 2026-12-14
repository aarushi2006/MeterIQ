const count = new Intl.NumberFormat("en-IN");

export default function RiskDonut({ high, medium, low }) {
  const bands = [
    { label: "High risk", value: high, color: "#b5372c" },
    { label: "Review", value: medium, color: "#c48213" },
    { label: "Normal", value: low, color: "#377363" },
  ];
  if (bands.some(({ value }) => value == null || !Number.isFinite(value) || value < 0)) {
    return <p>Risk breakdown unavailable.</p>;
  }
  const total = high + medium + low;
  if (!total) return <p>No meters have been classified yet.</p>;

  return (
    <div className="ops-risk">
      <div className="ops-ring" aria-hidden="true">
        <svg viewBox="0 0 120 120">
          {bands.map(({ label, value, color }, index) => {
            const start = bands.slice(0, index).reduce((sum, band) => sum + band.value, 0);
            return value > 0 && (
              <circle key={label} cx="60" cy="60" r="51" fill="none" strokeWidth="13"
                stroke={color} pathLength={total} strokeDasharray={`${value} ${total}`}
                strokeDashoffset={-start} transform="rotate(-90 60 60)" />
            );
          })}
        </svg>
        <div><strong>{count.format(total)}</strong>meters</div>
      </div>
      <ul>
        {bands.map(({ label, value, color }) => (
          <li key={label}>
            <span className="ops-dot" style={{background:color}} />
            {label}<b>{count.format(value)}</b>
            <span>{(value / total * 100).toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
