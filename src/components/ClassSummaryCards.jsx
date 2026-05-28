import { useMemo } from 'react'
import { buildClassSummary } from '../utils/gradeCalculator'

function formatValue(v, suffix = '') {
  return v !== null && v !== undefined && Number.isFinite(Number(v))
    ? `${v}${suffix}`
    : '—'
}

/**
 * 班级总览卡片（轻量级美化）
 * - 平均分 / 最高分 / 及格率（基于最新一次考试）
 */
export default function ClassSummaryCards({ gradeData }) {
  const summary = useMemo(() => buildClassSummary(gradeData, 60), [gradeData])

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Card
        label="最新考试平均分"
        value={formatValue(summary.avg)}
        hint={summary.latestExamName ? `（${summary.latestExamName}）` : ''}
      />
      <Card
        label="最新考试最高分"
        value={formatValue(summary.max)}
        hint={summary.latestExamName ? `（${summary.latestExamName}）` : ''}
      />
      <Card
        label="最新考试及格率"
        value={formatValue(summary.passRate, '%')}
        hint={summary.latestExamName ? `（${summary.latestExamName}）` : ''}
      />
    </div>
  )
}

function Card({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/90 px-5 py-4 shadow-sm">
      <p className="text-sm font-medium text-slate-600">
        {label} <span className="text-xs text-slate-400">{hint}</span>
      </p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  )
}

