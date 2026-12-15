import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ComponentType, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useRouter } from '@tanstack/react-router'
import {
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  CircleSlash,
  Loader2,
  ReceiptText,
  Ticket,
  XCircle,
} from 'lucide-react'

import { useAuth } from '@/lib/AuthProvider'
import {
  getUnreadCount,
  listNotifications,
  markAllRead,
  markRead,
  subscribeToNotifications,
} from '@/lib/notifications'
import type { AppNotification } from '@/lib/notifications'
import { relativeTime } from '@/components/notifications/relativeTime'
import { cn } from '@/lib/cn'

const KIND_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  registration_confirmed: CheckCircle2,
  refund_issued: ReceiptText,
  cancellation_approved: CircleSlash,
  cancellation_rejected: XCircle,
  session_changed: CalendarClock,
  waitlist_spot: Ticket,
}

/** Notifications whose details live in a child's "Past classes" list. */
const HISTORY_KINDS = new Set(['refund_issued', 'cancellation_approved'])

/**
 * Scroll to the first "Past classes" list and briefly highlight it. The page
 * may still be loading after navigation, so retry for a few seconds.
 */
function revealClassHistory(attempt = 0) {
  const el = document.querySelector<HTMLElement>('[data-class-history]')
  if (!el) {
    if (attempt < 20) {
      window.setTimeout(() => revealClassHistory(attempt + 1), 200)
    }
    return
  }
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el.classList.add('ring-2', 'ring-accent-400', 'ring-offset-4')
  window.setTimeout(
    () => el.classList.remove('ring-2', 'ring-accent-400', 'ring-offset-4'),
    2000,
  )
}

export function NotificationBell() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const router = useRouter()

  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<AppNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const panelId = useId()

  const refresh = useCallback(async () => {
    try {
      const [list, count] = await Promise.all([
        listNotifications(),
        getUnreadCount(),
      ])
      setItems(list)
      setUnread(count)
      setError(null)
    } catch (err) {
      console.error('Failed to load notifications:', err)
      setError('Could not load notifications.')
    } finally {
      setLoaded(true)
    }
  }, [])

  // Initial load + Realtime/polling updates while signed in.
  useEffect(() => {
    if (!userId) {
      setItems([])
      setUnread(0)
      setLoaded(false)
      return
    }
    setLoading(true)
    void refresh().finally(() => setLoading(false))
    return subscribeToNotifications(userId, () => void refresh())
  }, [userId, refresh])

  // Close on outside click and Escape.
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function toggle() {
    const next = !open
    setOpen(next)
    if (next) void refresh()
  }

  async function handleMarkAll() {
    const prevItems = items
    const prevUnread = unread
    const now = new Date().toISOString()
    setItems((list) => list.map((n) => ({ ...n, read_at: n.read_at ?? now })))
    setUnread(0)
    try {
      await markAllRead()
    } catch (err) {
      console.error('Failed to mark notifications read:', err)
      setItems(prevItems)
      setUnread(prevUnread)
      setError('Could not mark notifications as read.')
    }
  }

  function handleOpenItem(item: AppNotification) {
    if (!item.read_at) {
      const now = new Date().toISOString()
      setItems((list) =>
        list.map((n) => (n.id === item.id ? { ...n, read_at: now } : n)),
      )
      setUnread((c) => Math.max(0, c - 1))
      markRead(item.id).catch((err) => {
        console.error('Failed to mark notification read:', err)
        void refresh()
      })
    }

    setOpen(false)
    if (!item.link) return
    if (/^https?:\/\//i.test(item.link)) {
      window.location.assign(item.link)
      return
    }

    const samePage = item.link === window.location.pathname
    if (!samePage) router.history.push(item.link)

    // Refunds and cancellations: jump to the child's "Past classes" list.
    if (HISTORY_KINDS.has(item.kind)) {
      revealClassHistory()
    } else if (samePage) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  // Arrow keys move between rows.
  function onListKeyDown(e: ReactKeyboardEvent<HTMLUListElement>) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const buttons = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [],
    )
    if (buttons.length === 0) return
    e.preventDefault()
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next =
      e.key === 'ArrowDown'
        ? (index + 1) % buttons.length
        : (index - 1 + buttons.length) % buttons.length
    buttons[next]?.focus()
  }

  if (!userId) return null

  const badge = unread > 9 ? '9+' : String(unread)

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={
          unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'
        }
        className={cn(
          'relative flex h-10 w-10 items-center justify-center rounded-lg border text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
          open
            ? 'border-brand-200 bg-brand-50 text-brand-700'
            : 'border-slate-200',
        )}
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent-400 px-1 text-[10px] font-bold leading-none text-brand-950 ring-2 ring-white"
          >
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-[4.25rem] z-50 flex max-h-[min(32rem,calc(100vh-6rem))] animate-in flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div className="flex items-baseline gap-2">
              <h2 className="font-display text-base font-semibold text-ink">
                Notifications
              </h2>
              {unread > 0 && (
                <span className="text-xs text-slate-400">{unread} unread</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleMarkAll}
              disabled={unread === 0}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:pointer-events-none disabled:text-slate-300"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden />
              Mark all as read
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700"
            >
              {error}
            </p>
          )}

          <div className="flex-1 overflow-y-auto overscroll-contain">
            {loading && !loaded ? (
              <div className="flex items-center justify-center py-10 text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                <span className="sr-only">Loading notifications</span>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                  <CheckCheck className="h-5 w-5" aria-hidden />
                </span>
                <p className="text-sm font-semibold text-ink">
                  You're all caught up
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  New updates about your classes will appear here.
                </p>
              </div>
            ) : (
              <ul
                ref={listRef}
                onKeyDown={onListKeyDown}
                className="divide-y divide-slate-100"
              >
                {items.map((item) => {
                  const Icon = KIND_ICONS[item.kind] ?? Bell
                  const isUnread = !item.read_at
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleOpenItem(item)}
                        className={cn(
                          'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none',
                          isUnread && 'bg-brand-50/50',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                            isUnread
                              ? 'bg-brand-600 text-white'
                              : 'bg-slate-100 text-slate-500',
                          )}
                        >
                          <Icon className="h-4 w-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span
                              className={cn(
                                'text-sm leading-snug text-ink',
                                isUnread ? 'font-semibold' : 'font-medium',
                              )}
                            >
                              {item.title}
                            </span>
                            {isUnread && (
                              <>
                                <span
                                  aria-hidden
                                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent-400"
                                />
                                <span className="sr-only">Unread</span>
                              </>
                            )}
                          </span>
                          {item.body && (
                            <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-slate-500">
                              {item.body}
                            </span>
                          )}
                          <span className="mt-1 block text-[11px] text-slate-400">
                            <time dateTime={item.created_at}>
                              {relativeTime(item.created_at)}
                            </time>
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
