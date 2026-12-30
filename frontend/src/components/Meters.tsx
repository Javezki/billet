/** Ten-segment closeness / priority meters — scannable at a glance. */
export function Meter({ label, value, tone }: { label: string; value: number; tone?: 'priority' }) {
  return (
    <div className={`meter ${tone ?? ''}`} role="img" aria-label={`${label}: ${value} out of 10`}>
      <span>{label}</span>
      <span className="meter-track" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} className={i < value ? 'on' : undefined} />
        ))}
      </span>
      <b>{value}</b>
    </div>
  )
}

export function Meters({ closeness, priority }: { closeness: number; priority: number }) {
  return (
    <div className="meters">
      <Meter label="Closeness" value={closeness} />
      <Meter label="Priority" value={priority} tone="priority" />
    </div>
  )
}
