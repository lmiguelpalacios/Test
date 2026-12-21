import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search } from 'lucide-react'
import { getAccountMap } from '../../../data/chart-of-accounts'
import {
  ACCOUNT_TYPE_SHORT_LABELS,
  filterAccounts,
  groupAccountsByType,
} from '../../../data/accountSearch'
import type { Account } from '../../../types/accounting'

const accountsByNumber = getAccountMap()

interface AccountPickerProps {
  value: string
  onChange: (value: string) => void
  label: string
  labelledBy?: string
}

interface PopoverBox {
  top: number
  left: number
  width: number
  maxHeight: number
  placement: 'below' | 'above'
}

function measurePopover(anchor: HTMLElement): PopoverBox {
  const rect = anchor.getBoundingClientRect()
  const gutter = 8
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const width = Math.min(Math.max(rect.width, 280), viewportWidth - gutter * 2)
  const left = Math.min(Math.max(gutter, rect.left), viewportWidth - width - gutter)
  const spaceBelow = viewportHeight - rect.bottom - gutter
  const spaceAbove = rect.top - gutter
  const placement = spaceBelow < 240 && spaceAbove > spaceBelow ? 'above' : 'below'
  const maxHeight = Math.max(180, Math.min(360, placement === 'below' ? spaceBelow : spaceAbove))
  const top = placement === 'below' ? rect.bottom + 6 : Math.max(gutter, rect.top - maxHeight - 6)
  return { top, left, width, maxHeight, placement }
}

export function AccountPicker({ value, onChange, label, labelledBy }: AccountPickerProps) {
  const reactId = useId()
  const listId = `${reactId}-list`
  const searchId = `${reactId}-search`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const optionRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeNumber, setActiveNumber] = useState<string | null>(null)
  const [box, setBox] = useState<PopoverBox | null>(null)

  const selected = accountsByNumber.get(value.trim())
  const filtered = useMemo(() => filterAccounts(query), [query])
  const groups = useMemo(() => groupAccountsByType(filtered), [filtered])
  const flat = filtered
  const highlightedNumber =
    activeNumber && flat.some((account) => account.number === activeNumber)
      ? activeNumber
      : (flat[0]?.number ?? null)

  function close(restoreFocus = true) {
    setOpen(false)
    setQuery('')
    setActiveNumber(null)
    if (restoreFocus) triggerRef.current?.focus()
  }

  function openPicker() {
    setOpen(true)
    setQuery('')
    setActiveNumber(selected?.number ?? null)
  }

  function choose(account: Account) {
    onChange(account.number)
    close()
  }

  useEffect(() => {
    if (!open) return
    const update = () => {
      if (triggerRef.current) setBox(measurePopover(triggerRef.current))
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => searchRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return
      close(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  useEffect(() => {
    if (!open || !highlightedNumber) return
    optionRefs.current.get(highlightedNumber)?.scrollIntoView({ block: 'nearest' })
  }, [highlightedNumber, open])

  function moveActive(delta: number) {
    if (flat.length === 0) return
    const currentIndex = Math.max(
      0,
      flat.findIndex((account) => account.number === highlightedNumber),
    )
    const nextIndex = (currentIndex + delta + flat.length) % flat.length
    setActiveNumber(flat[nextIndex]?.number ?? null)
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPicker()
    }
  }

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveActive(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveActive(-1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActiveNumber(flat[0]?.number ?? null)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActiveNumber(flat[flat.length - 1]?.number ?? null)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const account = flat.find((item) => item.number === highlightedNumber) ?? flat[0]
      if (account) choose(account)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    }
  }

  const popover =
    open && box
      ? createPortal(
          <div
            ref={popoverRef}
            className={`account-picker-popover is-${box.placement}`}
            style={{
              top: box.top,
              left: box.left,
              width: box.width,
              maxHeight: box.maxHeight,
            }}
          >
            <label className="account-picker-search" htmlFor={searchId}>
              <Search size={16} aria-hidden />
              <input
                ref={searchRef}
                id={searchId}
                type="search"
                value={query}
                placeholder="Nummer oder Kontoname"
                autoComplete="off"
                aria-autocomplete="list"
                aria-controls={listId}
                aria-activedescendant={
                  highlightedNumber ? `${listId}-${highlightedNumber}` : undefined
                }
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onSearchKeyDown}
              />
            </label>
            <div
              id={listId}
              className="account-picker-list"
              role="listbox"
              aria-label="Konten aus dem Schulkontenrahmen"
            >
              {groups.length === 0 ? (
                <p className="account-picker-empty">Kein Konto passt zu dieser Suche.</p>
              ) : (
                groups.map((group) => (
                  <div key={group.type} className="account-picker-group">
                    <p className="account-picker-group-label">{group.label}</p>
                    {group.accounts.map((account) => {
                      const selectedOption = account.number === selected?.number
                      const active = account.number === highlightedNumber
                      return (
                        <button
                          key={account.number}
                          id={`${listId}-${account.number}`}
                          ref={(node) => {
                            if (node) optionRefs.current.set(account.number, node)
                            else optionRefs.current.delete(account.number)
                          }}
                          type="button"
                          role="option"
                          aria-selected={selectedOption}
                          className={`account-picker-option${active ? ' is-active' : ''}${
                            selectedOption ? ' is-selected' : ''
                          }`}
                          onMouseEnter={() => setActiveNumber(account.number)}
                          onClick={() => choose(account)}
                        >
                          <span className="account-number-pill">{account.number}</span>
                          <span className="account-picker-option-copy">
                            <span className="account-picker-option-name">{account.name}</span>
                            <span className="account-picker-option-meta">
                              {ACCOUNT_TYPE_SHORT_LABELS[account.type]} · {account.group}
                            </span>
                          </span>
                          {selectedOption ? <Check size={16} aria-hidden /> : null}
                        </button>
                      )
                    })}
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body,
        )
      : null

  return (
    <div className="account-picker">
      <button
        ref={triggerRef}
        type="button"
        className={`account-picker-trigger${selected ? ' has-value' : ''}${open ? ' is-open' : ''}`}
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close() : openPicker())}
        onKeyDown={onTriggerKeyDown}
      >
        {selected ? (
          <>
            <span className="account-number-pill">{selected.number}</span>
            <span className="account-picker-trigger-name">{selected.name}</span>
          </>
        ) : (
          <span className="account-picker-placeholder">
            {value.trim() ? `Unbekanntes Konto ${value.trim()}` : 'Konto suchen'}
          </span>
        )}
        <ChevronDown size={16} aria-hidden />
      </button>
      {popover}
    </div>
  )
}
