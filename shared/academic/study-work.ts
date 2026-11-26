export const studyWorkKinds = { cours: 'Cours', td: 'TD', concours: 'Concours', probleme: 'Problème' } as const

export type StudyWorkTarget = { kind: keyof typeof studyWorkKinds; resourceId: string }
export type StudyWorkCorrection = {
  links?: { label: string; url: string }[]
  exercises?: { title: string; steps: { stepTitle: string; content: string; math?: string }[] }[]
}

export type StudyWorkDepositContext = StudyWorkTarget & { title: string; correction?: StudyWorkCorrection }

export function isStudyCorrectionUrl(value: string) {
  if (/[\\\u0000-\u0020\u007f]/.test(value)) return false
  if (value.startsWith('/')) return !value.startsWith('//')
  const url = URL.parse(value)
  return /^https:\/\//i.test(value) && url?.protocol === 'https:' && !url.username && !url.password
}
