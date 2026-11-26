export type Category = 'ERRATUM' | 'PEDAGOGICAL_QUESTION' | 'TECHNICAL_ISSUE' | 'BOOK_SUGGESTION'
export type Status = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'
export type Person = { id: string; name: string }
export type Ticket = {
  id: string; userId: string; title: string; category: Category; status: Status;
  targetEntityRef: string | null; createdAt: string; updatedAt: string; resolvedAt: string | null;
  messages?: { content: string }[]; _count?: { messages: number };
}
export type Message = { id: string; senderId: string; senderRole: 'STUDENT' | 'ADMIN'; content: string; createdAt: string; readAt: string | null }
export type Thread = { before: string | null; messages: Message[] }
export type Statistics = { counts: Record<Status, number>; recent: Pick<Ticket, 'id' | 'title' | 'createdAt'>[] }
export type Tickets = { items: Ticket[]; count: number; pageSize: number }

export async function contactRequest<T>(path: string, method = 'GET', data?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/contact/' + path, {
    method, signal, headers: { 'Content-Type': 'application/json' }, body: data && JSON.stringify(data),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || 'Impossible de traiter la demande.')
  return result
}
