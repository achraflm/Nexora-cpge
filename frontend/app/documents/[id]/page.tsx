import { notFound, redirect } from 'next/navigation'
import { requireSession } from '@/lib/server-auth'
import { DocumentWorkspace } from '@/components/digital-workspace/DocumentWorkspace'
import '../workspace.css'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession()
  if (session.user.role !== 'STUDENT') redirect('/')
  const { id } = await params
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound()
  return <DocumentWorkspace key={id} id={id} />
}
