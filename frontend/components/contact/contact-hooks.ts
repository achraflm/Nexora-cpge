'use client'

import { useEffect, useState } from 'react'
import { contactRequest, type Status, type Thread, type Ticket } from '@/lib/contact-client'

export function useContactRefresh<T>(path: string | null, version: number, onData: (data: T) => void, onError: (message: string) => void) {
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    let active = false
    async function refresh() {
      if (active || document.hidden || !path) return
      active = true
      try {
        const result = await contactRequest<T>(path, 'GET', undefined, controller.signal)
        if (!controller.signal.aborted) onData(result)
      } catch (error) {
        if (!controller.signal.aborted) onError((error as Error).message)
      } finally { active = false }
    }
    void refresh()
    const timer = window.setInterval(refresh, 8000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
    // The callbacks are stable state setters or use only the current request key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, version])
}

export function useContactConversation(path: string, admin: boolean, onChange: () => void) {
  const [ticket, setTicket] = useState<Ticket>()
  const [thread, setThread] = useState<Thread>()
  const [older, setOlder] = useState<Thread>()
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)
  const role = admin ? 'ADMIN' : 'STUDENT'
  useContactRefresh<Ticket>(path, version, setTicket, setError)
  useContactRefresh<Thread>(path + '/messages', version, setThread, setError)
  const through = thread?.messages.at(-1)?.id
  const unread = thread?.messages.some(message => message.senderRole !== role && !message.readAt)
  useEffect(() => {
    if (!through || !unread) return
    contactRequest(path + '/read', 'PATCH', { through }).then(onChange).catch(error => setError(error.message))
    // Mark only messages already delivered to this view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, through, unread])

  async function action(work: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await work()
      setVersion(value => value + 1)
      onChange()
    } catch (error) { setError((error as Error).message) }
    finally { setBusy(false) }
  }

  const previous = older ? older.before : thread?.before
  const messages = [...new Map([...(older?.messages || []), ...(thread?.messages || [])].map(message => [message.id, message])).values()]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))

  return {
    ticket, thread, messages, previous, role, text, setText, busy, error,
    changeStatus: (status: Status) => action(() => contactRequest(path + '/status', 'PATCH', { status })),
    loadOlder: (before: string) => action(async () => {
      const result = await contactRequest<Thread>(path + '/messages?before=' + before)
      setOlder({ before: result.before, messages: [...result.messages, ...(older?.messages || [])] })
    }),
    reply: () => action(async () => {
      await contactRequest(path + '/messages', 'POST', { text })
      setText('')
    }),
  }
}
