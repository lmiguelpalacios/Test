import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { Search, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { SearchHit } from '../../learning/search/types'

export function LiveSearch({
  label,
  placeholder,
  hitsForQuery,
  emptyLabel = 'Keine Treffer in Lernzetteln oder Stichworten.',
}: {
  label: string
  placeholder: string
  hitsForQuery: (query: string) => SearchHit[]
  emptyLabel?: string
}) {
  const reactId = useId()
  const inputId = `${reactId}-input`
  const listId = `${reactId}-list`
  const navigate = useNavigate()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const hits = useMemo(() => hitsForQuery(query), [hitsForQuery, query])
  const showList = open && query.trim().length > 0
  const activeHit = activeIndex >= 0 ? hits[activeIndex] : hits[0]

  useEffect(() => {
    setActiveIndex(-1)
  }, [query])

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  function selectHit(hit: SearchHit) {
    setOpen(false)
    setQuery('')
    navigate(hit.href)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      if (hits.length === 0) return
      setActiveIndex((index) => (index < 0 ? 0 : (index + 1) % hits.length))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      if (hits.length === 0) return
      setActiveIndex((index) => (index < 0 ? hits.length - 1 : (index - 1 + hits.length) % hits.length))
      return
    }
    if (event.key === 'Enter') {
      if (!showList || !activeHit) return
      event.preventDefault()
      selectHit(activeHit)
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div className="learn-search" ref={rootRef}>
      <label className="learn-search-label" htmlFor={inputId}>
        {label}
      </label>
      <div className="learn-search-field">
        <Search size={16} aria-hidden />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && activeHit ? `${listId}-${activeHit.id}` : undefined}
          autoComplete="off"
          placeholder={placeholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setOpen(true)
          }}
          onFocus={() => {
            if (query.trim()) setOpen(true)
          }}
          onKeyDown={onKeyDown}
        />
        {query ? (
          <button
            type="button"
            className="learn-search-clear"
            aria-label="Suche leeren"
            onClick={() => {
              setQuery('')
              setOpen(false)
              inputRef.current?.focus()
            }}
          >
            <X size={16} aria-hidden />
          </button>
        ) : null}
      </div>
      {showList ? (
        <ul className="learn-search-list" id={listId} role="listbox" aria-label={label}>
          {hits.length === 0 ? (
            <li className="learn-search-empty" role="presentation">
              {emptyLabel}
            </li>
          ) : (
            hits.map((hit, index) => (
              <li
                key={hit.id}
                id={`${listId}-${hit.id}`}
                role="option"
                aria-selected={index === activeIndex || (activeIndex < 0 && index === 0)}
                className={`learn-search-option${
                  index === activeIndex || (activeIndex < 0 && index === 0) ? ' is-active' : ''
                }`}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectHit(hit)}
              >
                <span className="learn-search-option-top">
                  <span className="learn-search-option-title">{hit.title}</span>
                  <span className="learn-search-badge">{hit.badge}</span>
                </span>
                {hit.snippet ? <span className="learn-search-snippet">{hit.snippet}</span> : null}
                {hit.locked ? (
                  <span className="learn-search-lock">Free: in diesem Thema bereits eine andere Aufgabe geöffnet</span>
                ) : null}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
