'use client'

import { useMemo, type ReactNode } from 'react'
import { renderMathPreview } from '@/lib/katex-preview'

interface MathFormulaProps {
  math: string
  block?: boolean
  className?: string
  fallbackToText?: boolean
  invalidFallback?: ReactNode
}

export function MathFormula({ math, block = false, className = '', fallbackToText = false, invalidFallback }: MathFormulaProps) {
  const checked = fallbackToText || invalidFallback !== undefined
  const rendered = useMemo(() => {
    if (!math.trim()) return ''
    try {
      const { html, invalid } = renderMathPreview(math, block)
      return checked && invalid ? '' : html
    } catch {
      return ''
    }
  }, [math, block, checked])

  if (!rendered) {
    if (invalidFallback !== undefined) return <>{invalidFallback}</>
    return <span className={`inline-block font-mono text-xs opacity-70 ${className}`}>{math}</span>
  }

  return (
    <span
      className={`math-render ${block ? 'my-2 block overflow-x-auto text-center' : 'inline'} ${className}`}
      dangerouslySetInnerHTML={{ __html: rendered }}
    />
  )
}
