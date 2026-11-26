'use client'

import { ArrowLeft, Send } from 'lucide-react'
import type { Person } from '@/lib/contact-client'
import { categories, date, field, publishedDocument, statuses } from './contact-presentation'
import { useContactConversation } from './contact-hooks'

export function ContactConversation({ path, admin, people, onBack, onChange }: {
  path: string; admin: boolean; people: Person[]; onBack: () => void; onChange: () => void
}) {
  const {
    ticket, thread, messages, previous, role, text, setText, busy, error,
    changeStatus, loadOlder, reply,
  } = useContactConversation(path, admin, onChange)
  const next = ticket?.status === 'OPEN' ? 'IN_PROGRESS' : 'RESOLVED'
  return <article className="glowing-card min-w-0 rounded-2xl p-5" aria-label="Conversation">
    <button className="ui-button-secondary mb-3" onClick={onBack}><ArrowLeft size={16} /> Toutes les demandes</button>
    {error && <p role="alert" className="mb-3 text-sm text-red-500">{error}</p>}
    {!ticket ? <p role="status">Chargement de la conversation…</p> : <>
      <h2 className="break-all text-xl font-bold">{ticket.title}</h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{categories[ticket.category]} · {statuses[ticket.status]} · {date(ticket.createdAt)}</p>
      {admin && <p className="mt-2 break-all text-sm">Étudiant · {people.find(person => person.id === ticket.userId)?.name || ticket.userId}</p>}
      {ticket.targetEntityRef && <p className="mt-2 break-all text-sm">
        Ressource · <strong>{ticket.targetEntityRef}</strong>{' '}
        {publishedDocument.test(ticket.targetEntityRef) &&
          <a className="text-blue-500 underline" href={`/api/resources/${ticket.targetEntityRef.slice(4)}/file`} target="_blank" rel="noreferrer">Ouvrir le document</a>}
        {ticket.targetEntityRef.startsWith('https://elearning-cpge.com/') &&
          <a className="text-blue-500 underline" href={ticket.targetEntityRef} target="_blank" rel="noreferrer">Ouvrir la leçon</a>}
      </p>}
      {ticket.resolvedAt && <p className="mt-2 text-sm">Résolu le {date(ticket.resolvedAt)}</p>}
      {admin && ticket.status !== 'RESOLVED' && <button className="ui-button-secondary mt-3" disabled={busy} onClick={() => void changeStatus(next)}>{next === 'IN_PROGRESS' ? 'Prendre en charge' : 'Résoudre la demande'}</button>}
      {!thread && <p className="mt-4 text-sm" role="status">Chargement des messages…</p>}
      {previous && <button className="ui-button-secondary mt-4" disabled={busy} onClick={() => void loadOlder(previous)}>Messages précédents</button>}
      <ol className="my-4 grid gap-3" aria-live="polite">
        {messages.map(message => <li key={message.id} className={`max-w-[90%] rounded-2xl px-4 py-3 ${message.senderRole === role ? 'justify-self-end bg-blue-500/15' : 'justify-self-start bg-slate-500/10'}`}>
          <p className="text-xs font-semibold text-blue-500">{message.senderRole === role ? 'Vous' : people.find(person => person.id === message.senderId)?.name || (message.senderRole === 'ADMIN' ? 'Administration' : 'Étudiant')}</p>
          <p className="my-1 whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{message.content}</p>
          <time className="text-xs text-slate-500 dark:text-slate-400" dateTime={message.createdAt}>{date(message.createdAt)}</time>
        </li>)}
      </ol>
      {ticket.status !== 'RESOLVED' && <form className="grid gap-2" onSubmit={event => {
        event.preventDefault()
        void reply()
      }}>
        <textarea className={field} aria-label="Votre réponse" placeholder="Écrire une réponse…" rows={3} required maxLength={6000} value={text} onChange={event => setText(event.target.value)} />
        <button type="submit" disabled={busy || !text.trim()} className="ui-button-primary justify-self-end disabled:opacity-40"><Send size={16} /> Répondre</button>
      </form>}
    </>}
  </article>
}
