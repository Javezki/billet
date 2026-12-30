import { useMemo, useRef, useState } from 'react'
import { formatLocation, searchCities, type CityEntry } from '../lib/cities'

interface Props {
  location: string | null
  onChange: (location: string) => void
  /** Called when a known city is picked (or the typed text matches one). */
  onCityPick: (city: CityEntry) => void
  id?: string
}

/**
 * Location field with offline city autocomplete. Picking a suggestion fills
 * "City, Region, Country"; the parent sets the timezone from the same pick.
 * Free text is still allowed — only a recognised city triggers autofill.
 */
export default function LocationInput({ location, onChange, onCityPick, id }: Props) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const suggestions = useMemo(() => searchCities(location ?? ''), [location])

  const pick = (city: CityEntry) => {
    onChange(formatLocation(city))
    onCityPick(city)
    setOpen(false)
  }

  const showList = open && suggestions.length > 0

  return (
    <div className="field autocomplete">
      <label htmlFor={id}>Location</label>
      <input
        ref={inputRef}
        id={id}
        value={location ?? ''}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(0) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!showList) return
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % suggestions.length) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + suggestions.length) % suggestions.length) }
          else if (e.key === 'Enter') { e.preventDefault(); pick(suggestions[active]) }
          else if (e.key === 'Escape') setOpen(false)
        }}
        placeholder="Start typing a city…"
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-haspopup="listbox"
      />
      {showList && (
        <ul className="suggestions" role="listbox" aria-label="City suggestions">
          {suggestions.map((city, i) => (
            <li key={`${city.name}-${city.country}-${i}`} role="option" aria-selected={i === active}
                className={i === active ? 'active' : undefined}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => { e.preventDefault(); pick(city) }}>
              <strong>{city.name}</strong>
              <span>{[city.admin, city.country].filter(Boolean).join(', ')}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="field-hint">Pick a city to fill in region, country and timezone — or type your own.</p>
    </div>
  )
}
