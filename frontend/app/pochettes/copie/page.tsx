import Link from 'next/link'
import { notFound } from 'next/navigation'
import { StudyWorkRender } from '@/components/StudyWorkRender'
import { LegacyStudyWorkDeposit } from '@/components/LegacyStudyWorkDeposit'
import { PochetteScan } from '@/components/PochetteScan'
import { CourseLatex } from '@/components/CourseLatex'
import { MathFormula } from '@/components/MathFormula'
import { gateway, requireSession } from '@/lib/server-auth'
import { studyWorkKinds, workApiUrl, workImageName, workTitle, type StudyWork } from '@/lib/study-work'
import { compileStudyWork, isCompleteStudyWork } from '@/lib/study-work-latex'
import { PrintButton } from './PrintButton'
import '../../documents/workspace.css'

export default async function Page({ searchParams }: {
  searchParams: Promise<{ kind?: string; resourceId?: string }>
}) {
  const session = await requireSession()
  const { kind, resourceId } = await searchParams
  if (!kind || !Object.hasOwn(studyWorkKinds, kind) || typeof resourceId !== 'string' || !resourceId.trim() || resourceId.length > 500) notFound()
  const query = new URLSearchParams({ kind, resourceId }).toString()
  const response = await gateway('/exams/study-work?' + query, { headers: { Authorization: `Bearer ${session.accessToken}` } }).catch(() => null)
  if (!response?.ok) return <main className="mx-auto max-w-4xl space-y-4 p-6">
    <Link href="/pochettes" className="ui-button-secondary">Mes pochettes</Link>
    <p role="status">La copie est momentanément indisponible.</p>
  </main>
  const work = await response.json() as StudyWork | null
  if (!work) notFound()
  const url = workApiUrl(work)
  const imageName = workImageName(work)
  const photo = url + '&file=photo'
  const latex = work.latex
  const rendering = latex ? compileStudyWork(latex) : undefined
  const complete = rendering ? isCompleteStudyWork(latex, work.transcriptionStatus, rendering) : false
  const scans = work.scans ?? []
  const correctionLinks = work.correction?.links ?? []
  const exercises = work.correction?.exercises ?? []
  const hasCorrection = correctionLinks.length > 0 || exercises.length > 0
  const showCorrection = work.kind !== 'cours' || hasCorrection
  const showCopy = Boolean(rendering || (imageName && !complete))
  const sectionCount = Number(scans.length > 0) + Number(showCopy) + Number(hasCorrection)

  return <main className="mx-auto max-w-5xl space-y-5 p-4 sm:p-8 print:max-w-none print:p-0 print:text-black">
    <Link href="/pochettes" className="ui-button-secondary print:hidden">Toutes mes pochettes</Link>
    <header className="space-y-1 border-b border-slate-200 pb-5 dark:border-white/10 print:border-0">
      <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 print:text-black">{studyWorkKinds[work.kind]}</p>
      <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">{workTitle(work)}</h1>
    </header>
    {sectionCount > 1 && <nav aria-label="Dans cette copie" className="flex flex-wrap gap-2 print:hidden">
      {scans.length > 0 && <a href="#copy-transcription" className="ui-button-secondary">Travail numérisé</a>}
      {showCopy && <a href="#copy-work" className="ui-button-secondary">Ma copie</a>}
      {hasCorrection && <a href="#copy-correction" className="ui-button-secondary">Corrigé</a>}
    </nav>}
    <nav aria-label="Fichiers de la pochette" className="flex flex-wrap gap-2 print:hidden">
      {imageName && <a href={photo} download={imageName} className="ui-button-secondary">Télécharger la photo originale</a>}
      {imageName && !complete && <LegacyStudyWorkDeposit kind={work.kind} resourceId={work.resourceId} title={workTitle(work)}
        actionLabel={latex ? 'Corriger la transcription' : 'Transcrire la photo'} />}
      {latex && <a href={url + '&file=latex'} className="ui-button-secondary">Source LaTeX (.tex)</a>}
      {rendering?.valid && <PrintButton />}
    </nav>
    {scans.length > 0 && <section id="copy-transcription" aria-labelledby="copy-transcription-title" tabIndex={-1} className="scroll-mt-4 space-y-3">
      <h2 id="copy-transcription-title" className="text-lg font-semibold">Mon travail numérisé</h2>
      {scans.map(scan => <PochetteScan key={scan.id} scan={{ id: scan.id, name: scan.title, confirmed: true }} />)}
    </section>}
    {showCopy && <article id="copy-work" tabIndex={-1} aria-labelledby="copy-work-title" className="scroll-mt-4 space-y-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/15 dark:bg-slate-900 sm:p-6 print:border-0 print:bg-white print:p-0 [&_*]:print:text-black">
      <h2 id="copy-work-title" className="text-lg font-semibold">{rendering ? 'Copie mise en page' : 'Photo de la copie'}</h2>
      {rendering && <>
        {!complete && <p role="status" className="text-sm text-amber-800 dark:text-amber-200 print:hidden">
          {rendering.valid ? 'Vérifiez les passages incertains avant de valider la transcription.' : 'Certaines formules n’ont pas pu être mises en page. Corrigez le LaTeX ou relancez la lecture.'}
        </p>}
        <StudyWorkRender rendering={rendering} />
      </>}
      {imageName && !complete && <figure className={latex ? 'space-y-2 border-t border-slate-200 pt-4 print:hidden' : 'space-y-2 print:hidden'}>
        {rendering && <figcaption className="text-sm font-semibold">Photo de la copie</figcaption>}
        {/* The image is private and goes through an authenticated route. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="Photo déposée, avec les schémas dessinés sur la copie" className="max-h-[75vh] max-w-full object-contain print:max-h-[90vh]" />
      </figure>}
    </article>}
    {showCorrection && <section id="copy-correction" aria-labelledby="copy-correction-title" tabIndex={-1}
      className="scroll-mt-4 space-y-4 rounded-2xl border border-slate-200 p-4 dark:border-white/15 sm:p-6">
      <h2 id="copy-correction-title" className="text-lg font-semibold">Corrigé</h2>
      {correctionLinks.length > 0 && <ul className="flex flex-wrap gap-2">{correctionLinks.map(link => <li key={link.label + ':' + link.url}>
        <a href={link.url} target="_blank" rel="noopener noreferrer" className="ui-button-secondary">{link.label}</a>
      </li>)}</ul>}
      {exercises.map((exercise, index) => <details key={index} className="rounded-xl border border-slate-200 p-3 dark:border-white/15">
        <summary className="cursor-pointer font-semibold">{exercise.title}</summary>
        <ol className="mt-3 space-y-3">{exercise.steps.map((step, stepIndex) => <li key={stepIndex} className="space-y-1 text-sm">
          {step.stepTitle && <h3 className="font-semibold">{step.stepTitle}</h3>}
          <CourseLatex value={step.content} />
          {step.math && <MathFormula math={step.math} block fallbackToText />}
        </li>)}</ol>
      </details>)}
      {!hasCorrection && <p className="text-sm text-slate-600 dark:text-slate-400">Aucun corrigé n’est disponible pour ce travail.</p>}
    </section>}
  </main>
}
