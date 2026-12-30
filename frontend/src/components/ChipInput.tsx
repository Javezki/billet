import { useRef, useState, type KeyboardEvent } from 'react'
import { parseListField } from '../lib/format'

interface Props {
  label: string
  value: string[]
  onChange: (next: string[]) => void
  placeholder?: string
  hint?: string
  tone?: 'good' | 'bad' | ''
  id?: string
}

/**
 * Tag-style list editor: type and press Enter / comma / Tab, or paste a
 * comma-separated list. Chips can be removed with × or Backspace on empty input.
 */
export default function ChipInput({ label, value, onChange, placeholder, hint, tone = '', id }: Props) {
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const add = (raw: string) => {
    const items = parseListField(raw)
    if (!items.length) return
    const merged = [...value]
    for (const item of items) {
      if (!merged.some((v) => v.toLowerCase() === item.toLowerCase())) merged.push(item)
    }
    onChange(merged)
    setDraft('')
  }

  const removeAt = (index: number) => onChange(value.filter((_, i) => i !== index))

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ';') {
      e.preventDefault()
      add(draft)
    } else if (e.key === 'Backspace' && !draft) {
      e.preventDefault()
      removeAt(value.length - 1)
    } else if (e.key === 'ArrowDown' && value.length) {
      e.preventDefault()
      inputRef.current?.setSelectionRange(draft.length, draft.length)
    }
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="chip-editor" onClick={() => inputRef.current?.focus()}>
        {value.map((item, i) => (
          <span key={`${item}-${i}`} className={`chip editable ${tone}`}>
            {item}
            <button type="button" className="chip-x" aria-label={`Remove ${item}`} onClick={(e) => { e.stopPropagation(); removeAt(i) }}>×</button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => add(draft)}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text')
            if (/[,\n;]/.test(text)) { e.preventDefault(); add(text) }
          }}
          placeholder={value.length ? '' : placeholder}
          aria-label={label}
        />
      </div>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  )
}
