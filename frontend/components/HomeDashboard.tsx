'use client'
import { ArrowRight } from 'lucide-react'
import {
  CourseIcon,
  FormulaPracticeIcon,
  ProblemsIcon,
  RecordMedalIcon,
  RegularityIcon,
  RevisionTimeIcon,
  StreakMark,
  SubmittedCopyIcon,
  ValidatedCheckIcon,
} from './ui/nexora-icons'
import { AchievementBadgesCard } from './AchievementBadgesCard'
import { ActivityBar } from './ActivityBar'
import { CpgeBadge } from './CpgeBadge'
import type { UserProfile } from '@/lib/auth'
import type { RecentDocument } from '@/lib/study-activity'
export interface DashboardData {
  today: string
  year: number
  totals: {
    studyMinutes: number; lessonsRead: number; exercisesSolved: number; problemsWritten: number; qcmCompleted: number;
    copiesSubmitted: number; tdSubmitted: number; concoursSubmitted: number; problemsCompleted: number;
  }
  subjects: { code: string; name: string; studyMinutes: number; lessonsRead: number; exercisesSolved: number }[]
  streak: { current: number; longest: number }
  heatmap: { date: string; minutes: number }[]
  recentDocuments: RecentDocument[]
}

const recentDate = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Casablanca', day: 'numeric', month: 'short', year: 'numeric' })
const documentLabels = { course: 'Cours', td: 'Travaux dirigés', statement: 'Énoncé', correction: 'Corrigé' }

function SectionHeading({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-[15px] font-bold tracking-[-0.02em] text-[#172033] dark:text-[#eaf2ff]">{title}</h2>
      {action && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="text-xs font-semibold text-[#3978F6] transition hover:text-[#101B33] dark:text-[#6b9bff] dark:hover:text-white"
        >
          {action}
        </button>
      )}
    </div>
  )
}

function RevisionChart({data}:{data:DashboardData|null}) {
  const axes=[{code:'MATH',name:'Mathématiques'},{code:'PHYS',name:'Physique-Chimie'},{code:'SI',name:'SII'},{code:'INFO',name:'Informatique'}].map(axis=>({...axis,minutes:data?.subjects.find(s=>s.code===axis.code)?.studyMinutes || 0}))
  const maximum=Math.max(60,Math.ceil(Math.max(...axes.map(a=>a.minutes))/60)*60)
  const center = { x: 135, y: 86 }
  const radius = 62
  const point = (index: number, ratio: number) => {
    const angle = -Math.PI / 2 + index * Math.PI / 2
    return [center.x + Math.cos(angle) * radius * ratio, center.y + Math.sin(angle) * radius * ratio]
  }
  const polygon=(ratio:number)=>axes.map((_,i)=>point(i,ratio).join(',')).join(' ')
  const duration=(minutes:number)=>`${Math.floor(minutes/60)} h ${String(minutes%60).padStart(2,'0')}`
  return <div className="@container mt-2">
    <div className="grid items-center gap-4 @[410px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <svg viewBox="0 0 270 174" className="mx-auto w-full max-w-[280px] text-slate-500 dark:text-slate-400" role="img" aria-label={`Diagramme radar du temps de révision : ${axes.map(a=>`${a.name} ${duration(a.minutes)}`).join(', ')}`}>
        {[0.25,0.5,0.75,1].map(r=><polygon key={r} points={polygon(r)} fill="none" stroke="currentColor" strokeOpacity="0.2"/>)}
        {axes.map((a,i)=>{const [x,y]=point(i,1);return <line key={a.code} x1={center.x} y1={center.y} x2={x} y2={y} stroke="currentColor" strokeOpacity="0.25"/>})}
        {[0.5,1].map(r=><text key={r} x={center.x+7} y={center.y-radius*r+8} fontSize="11" fill="currentColor">{maximum*r/60} h</text>)}
        <polygon points={axes.map((a,i)=>point(i,a.minutes/maximum).join(',')).join(' ')} fill="#3978f6" fillOpacity="0.2" stroke="#6096ff" strokeWidth="2.5" strokeLinejoin="round"/>
        {axes.map((axis, index) => {
          const [x, y] = point(index, axis.minutes / maximum)
          return (
            <circle key={axis.code} cx={x} cy={y} r="4" fill="#6096ff" stroke="white" strokeWidth="1.5">
              <title>{`${axis.name} : ${duration(axis.minutes)}`}</title>
            </circle>
          )
        })}
        <text x={center.x} y="14" textAnchor="middle" fontSize="12" fill="currentColor">Mathématiques</text>
        <text x="205" y="82" fontSize="11" fill="currentColor"><tspan x="205">Physique</tspan><tspan x="205" dy="14">Chimie</tspan></text>
        <text x={center.x} y="167" textAnchor="middle" fontSize="12" fill="currentColor">SII</text>
        <text x="65" y="90" textAnchor="end" fontSize="11" fill="currentColor">Informatique</text>
      </svg>
      <div className="grid min-w-0 gap-2.5">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <strong className="text-3xl font-bold">{duration(data?.totals.studyMinutes || 0)}</strong>
          <span className="text-xs text-slate-500 dark:text-slate-400">cette année</span>
        </p>
        <dl className="grid gap-1.5 text-xs">
          {axes.map(axis => (
            <div key={axis.code} className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">{axis.name}</dt>
              <dd className="whitespace-nowrap font-bold tabular-nums">{duration(axis.minutes)}</dd>
            </div>
          ))}
          {data?.subjects.filter(subject => subject.code === 'LANG' && subject.studyMinutes > 0).map(subject => (
            <div key={subject.code} className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">{subject.name}</dt>
              <dd className="whitespace-nowrap font-bold tabular-nums">{duration(subject.studyMinutes)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Même échelle sur les quatre axes · 0 à {maximum/60} h</p>
      </div>
    </div>
  </div>
}

function StatCard({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string; strokeWidth?: number; size?: number }>; label: string; value: string }) {
  return (
    <div className="border-l border-[#e4eaf3] pl-4 first:border-l-0 first:pl-0 dark:border-[#1b3152]">
      <p className="text-xs font-medium text-[#71809A] dark:text-[#91a9c8]">{label}</p>
      <div className="mt-1.5 flex items-center gap-2">
        <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-slate-200/80 bg-slate-50 text-[#1e3a8a] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#93b8ff]">
          <Icon className="size-3.5" strokeWidth={1.65} />
        </span>
        <p className="text-xl font-bold tabular-nums tracking-tight text-[#172033] dark:text-[#eaf2ff]">{value}</p>
      </div>
    </div>
  )
}

export function HomeDashboard({ user, data, onNavigate, onOpenDocument, onRetry }: {
  user: UserProfile
  data: DashboardData | null
  onNavigate: (tab: 'cours' | 'annales' | 'problemes') => void
  onOpenDocument: (document: RecentDocument) => void
  onRetry: () => void
}) {
 const progress=Math.min(100,Math.round((data?.totals.lessonsRead || 0)/40*100))
 const recentDocuments = data?.recentDocuments ?? []
 const goals=[
 {id:'lessons',title:'Approfondir les cours',detail:`${data?.totals.lessonsRead || 0} leçons sur 40`,progress,icon:CourseIcon},
 {id:'regularity',title:'Objectif régularité',detail:`${data?.streak.current || 0} jours sur 20`,progress:Math.min(100,(data?.streak.current || 0)*5),icon:RegularityIcon},
 {id:'writing',title:'Rédaction soignée',detail:`${data?.totals.problemsWritten || 0} problèmes sur 20`,progress:Math.min(100,(data?.totals.problemsWritten || 0)*5),icon:ProblemsIcon},
 {id:'practice',title:'Pratique des exercices',detail:`${data?.totals.exercisesSolved || 0} exercices sur 100`,progress:Math.min(100,data?.totals.exercisesSolved || 0),icon:FormulaPracticeIcon}]
 return (
        <main className="relative mx-auto max-w-[1440px] px-5 py-7 lg:px-8 lg:py-9">
          <div className="relative z-10">
            <div className="student-heading mb-7 flex flex-wrap items-end justify-between gap-5">
              <div>
                <p className="ui-eyebrow">Mon espace étudiant</p>
                <h1 className="text-[26px] sm:text-[32px] text-[#101b33] dark:text-[#eaf2ff]">
                  Bonjour {user.firstName || user.name.split(' ')[0]}.
                </h1>
                <p className="ui-page-description">Un cours à approfondir, un exercice à travailler. À vous de choisir.</p>
              </div>
              <div className="dashboard-actions flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => onNavigate('cours')} className="ui-button-primary">
                  <CourseIcon size={16} strokeWidth={1.7} /> Accéder aux cours <ArrowRight className="size-4" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => onNavigate('annales')} className="ui-button-secondary">Consulter les annales</button>
              </div>
            </div>

            {/* Glowing divider under header */}
            <div className="glowing-divider mb-6" />{!data && <p role="alert">Statistiques indisponibles. <button className="underline" onClick={onRetry}>Réessayer</button></p>}{user.email.endsWith("@example.test") && <p className="mb-4 text-sm text-blue-500">Compte de démonstration · activités fictives.</p>}

            {data && <>
            {/* Top Row: Profile Card, Radar Chart, Achievements with Glowing Edges */}
            <div className="student-overview grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_1.45fr_1fr]">
              {/* Student Profile Card */}
              <section className="student-profile-card relative overflow-hidden rounded-2xl backdrop-blur-md bg-[#101b33]/85 dark:bg-slate-900/75 p-6 text-white shadow-none border border-[#3978F6]/35">
                {/* Image de fond décorative (bibliothèque) + voile pour la lisibilité du texte */}
                <img
                  src="/images/dashboard-bibliotheque.jpg"
                  alt=""
                  aria-hidden="true"
                  className="profile-card-bg"
                  draggable={false}
                />
                <div className="profile-card-overlay" aria-hidden="true" />

                <div className="profile-card-content relative">
                  <p className="text-xs font-medium text-[#aab8d0]">Ma progression</p>
                  <h2 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-bold">{user.name} <CpgeBadge badge={user.badge} userId={user.id} /></h2>
                  <p className="mt-0.5 text-xs text-[#aab8d0]">{['CPGE', user.stream, user.year].filter(Boolean).join(' · ')}</p>

                  <div className="mt-4 flex items-center gap-4">
                    <div className="relative flex size-[64px] shrink-0 items-center justify-center rounded-full border border-[#729bf2] text-xs font-bold shadow-none">
                      <svg className="absolute inset-[-4px] size-[70px] -rotate-90">
                        <circle
                          cx="35"
                          cy="35"
                          r="31"
                          fill="none"
                          stroke="#3978F6"
                          strokeWidth="4"
                          strokeDasharray="195"
                          strokeDashoffset={195*(1-progress/100)}
                          strokeLinecap="round"
                        />
                      </svg>
                      {progress}%
                    </div>
                    <div>
                      <p className="text-xs text-[#aab8d0]">Objectif : 40 leçons</p>
                      <p className="mt-1 text-sm font-semibold">Continuez vos efforts</p>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-3 divide-x divide-white/15">
                    <div className="pr-3" role="status" aria-label={`Régularité : ${data?.streak.current || 0} ${(data?.streak.current || 0) === 1 ? 'jour' : 'jours'} de suite`}>
                      <p className="text-xs text-[#aab8d0]">Série</p>
                      <p className="mt-1 flex items-center gap-1.5 text-lg font-bold tabular-nums text-white">
                        <StreakMark size={24} days={data?.streak.current || 0} className="shrink-0" />
                        <span>
                          {data?.streak.current || 0}{' '}
                          <span className="text-xs font-normal text-[#aab8d0]">{(data?.streak.current || 0) === 1 ? 'jour' : 'jours'}</span>
                        </span>
                      </p>
                    </div>
                    <div className="pl-4">
                      <p className="text-xs text-[#aab8d0]">Leçons</p>
                      <p className="mt-1 text-lg font-bold tabular-nums">
                        {data?.totals.lessonsRead || 0} <span className="text-xs font-normal text-[#aab8d0]">étudiées</span>
                      </p>
                    </div>
                    <div className="pl-4">
                      <p className="text-xs text-[#aab8d0]">Problèmes</p>
                      <p className="mt-1 text-lg font-bold tabular-nums">
                        {data?.totals.problemsWritten || 0} <span className="text-xs font-normal text-[#aab8d0]">rédigés</span>
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Radar Chart Card */}
              <section className="glowing-card rounded-2xl p-5 shadow-lg backdrop-blur-md bg-white/80 dark:bg-slate-900/75 border border-slate-200/60 dark:border-white/10">
                <SectionHeading title="Mes révisions" />
                <RevisionChart data={data} />
              </section>

              {/* Thematic Achievement Badges Card (Linear / Raycast / Duolingo Pro Style) */}
              <AchievementBadgesCard items={goals} className="student-goals-card" />
            </div>

            <div className="my-6" />
            {/* Revision History & Global Statistics */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.7fr_1fr]">
              {/* Revision History Table */}
              <section className="recent-study-card glowing-card rounded-2xl p-5 shadow-lg backdrop-blur-md bg-white/80 dark:bg-slate-900/75 border border-slate-200/60 dark:border-white/10">
                <SectionHeading
                  title="Derniers documents consultés"
                  action="Voir les cours"
                  onAction={() => onNavigate('cours')}
                />
                {/* Mobile Card List (zero horizontal scroll on phones) */}
                <div className="mt-4 space-y-2.5 md:hidden">
                  {!recentDocuments.length && (
                    <p className="py-4 text-xs text-[#71809A] dark:text-[#91a9c8]">
                      {data ? 'Les documents que vous ouvrez apparaîtront ici.' : 'Historique indisponible.'}
                    </p>
                  )}
                  {recentDocuments.map((document) => (
                    <div
                      key={JSON.stringify([document.section, document.documentId, document.part])}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#e4eaf3] bg-white/70 p-3 dark:border-[#1b3152] dark:bg-white/[0.03]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px] font-semibold text-[#71809A] dark:text-[#91a9c8]">
                          <span className="text-[#172033] dark:text-[#eaf2ff]">{document.subject}</span>
                          <span>·</span>
                          <time dateTime={document.openedAt}>{recentDate.format(new Date(document.openedAt))}</time>
                        </div>
                        <p className="mt-1 truncate text-xs font-bold text-[#172033] dark:text-[#eaf2ff]">{document.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#71809A] dark:text-[#91a9c8]">{documentLabels[document.part]}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenDocument(document)}
                        aria-label={`Ouvrir ${document.title} (${documentLabels[document.part]})`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#3978F6]/30 bg-[#edf4ff] px-3 py-2 text-xs font-bold text-[#3978F6] transition hover:bg-[#3978F6] hover:text-white dark:border-white/10 dark:bg-[#102342] dark:text-[#8db5ff]"
                      >
                        <span>Ouvrir</span>
                        <ArrowRight className="size-3" strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="mt-4 hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[620px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#e4eaf3] text-xs font-bold uppercase tracking-wider text-[#71809A] dark:border-[#1b3152] dark:text-[#91a9c8]">
                        <th className="pb-3 font-semibold">Matière</th>
                        <th className="pb-3 font-semibold">Document</th>
                        <th className="pb-3 font-semibold">Consulté le</th>
                        <th className="pb-3 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody>{!recentDocuments.length && <tr><td colSpan={4} className="py-5">{data ? 'Les documents que vous ouvrez apparaîtront ici.' : 'Historique indisponible.'}</td></tr>}
                      {recentDocuments.map((document) => (
                        <tr key={JSON.stringify([document.section, document.documentId, document.part])} className="border-b border-[#f0f3f8] last:border-0 dark:border-[#13233c]">
                          <td data-label="Matière" className="py-3 text-xs font-semibold text-[#172033] dark:text-[#eaf2ff]">
                            {document.subject}
                          </td>
                          <td data-label="Contenu" className="py-3">
                            <p className="text-xs font-semibold text-[#172033] dark:text-[#eaf2ff]">{document.title}</p>
                            <p className="mt-0.5 text-xs text-[#71809A] dark:text-[#91a9c8]">{documentLabels[document.part]}</p>
                          </td>
                          <td data-label="Consulté le" className="py-3 text-xs text-[#71809A] dark:text-[#91a9c8]">
                            <time dateTime={document.openedAt}>{recentDate.format(new Date(document.openedAt))}</time>
                          </td>
                          <td data-label="Action" className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => onOpenDocument(document)}
                              aria-label={`Ouvrir ${document.title} (${documentLabels[document.part]})`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#3978F6]/30 bg-[#edf4ff] px-2.5 py-1 text-xs font-bold text-[#3978F6] shadow-none transition hover:bg-[#3978F6] hover:text-white hover:shadow-none dark:border-white/10 dark:bg-[#102342] dark:text-[#8db5ff]"
                            >
                              <span>Ouvrir</span>
                              <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Global Stats with Phosphor Icons */}
              <section className="glowing-card rounded-2xl p-5 shadow-lg backdrop-blur-md bg-white/80 dark:bg-slate-900/75 border border-slate-200/60 dark:border-white/10">
                <SectionHeading title="Cette année" />
                <div className="mt-5 grid grid-cols-2 gap-y-5">
                  <StatCard icon={RevisionTimeIcon} label="Temps de révision" value={`${Math.floor((data?.totals.studyMinutes || 0)/60)} h ${(data?.totals.studyMinutes || 0)%60} min`} />
                  <StatCard icon={SubmittedCopyIcon} label="Copies rendues" value={String(data?.totals.copiesSubmitted || 0)} />
                  <StatCard icon={ValidatedCheckIcon} label="Exercices validés" value={String(data?.totals.exercisesSolved || 0)} />
                </div>
                <div className="mt-5 flex items-center gap-2 border-t border-[#e4eaf3] pt-3.5 text-xs text-[#71809A] dark:border-[#1b3152] dark:text-[#91a9c8]">
                  <RecordMedalIcon size={15} strokeWidth={1.65} className="text-[#1e3a8a] dark:text-[#93b8ff] shrink-0" />
                  <span>
                    <strong className="tabular-nums text-[#172033] dark:text-[#eaf2ff]">{data?.streak.longest || 0} jours</strong> : votre meilleure série
                  </span>
                </div>
              </section>
            </div>
            <div className="mt-6"><ActivityBar activity={data?.heatmap || []} today={data?.today} streak={data?.streak.current || 0} /></div>
            </>}
          </div>
        </main>

 )
}
