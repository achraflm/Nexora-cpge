import { redirect } from 'next/navigation'
import { requireSession } from '@/lib/server-auth'
import { readLaunchContext } from '@/lib/digital-workspace'
import { WorkspaceDashboard } from '@/components/digital-workspace/WorkspaceDashboard'
import './workspace.css'

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession()
  if (session.user.role !== 'STUDENT') redirect('/')
  return <WorkspaceDashboard context={readLaunchContext(await searchParams)} />
}
