import { useEffect, useMemo, useRef, useState } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import {
  CORE_SUBJECTS,
  GROUP_YSE,
  GROUP_ZSD,
} from '../utils/subjects'
import { getStudentStats } from '../utils/gradeCalculator'

function formatScore(value) {
  return value !== null && value !== undefined && Number.isFinite(Number(value))
    ? value
    : '—'
}

/**
 * 学生个人成绩档案（V3：各科明细 + PDF 导出）
 */
export default function StudentModal({ student, onClose }) {
  const reportRef = useRef(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const chartData = useMemo(() => {
    if (!student?.series?.length) return []
    return student.series.map((item) => ({
      examName: String(item.examName ?? ''),
      score: Number(item.score),
    }))
  }, [student])

  const examDetails = student?.examDetails ?? []

  if (!student) return null

  const { name } = student
  const stats = getStudentStats(chartData)

  const handleExport = async () => {
    setExportError('')
    setExporting(true)
    try {
      const { exportStudentReportPdf } = await import('../utils/exportReport')
      await exportStudentReportPdf(reportRef.current, name)
    } catch (err) {
      setExportError(err.message || '导出失败，请重试')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-xl font-bold text-slate-800">{name} · 成绩档案</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="rounded-lg bg-[#1e6fd9] px-4 py-2 text-sm font-medium text-white hover:bg-[#1558b8] disabled:opacity-60"
            >
              {exporting ? '正在生成 PDF…' : '导出个人成绩报告'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              aria-label="关闭"
            >
              ✕
            </button>
          </div>
        </div>

        {exportError && (
          <p className="shrink-0 px-6 pt-2 text-sm text-red-600">{exportError}</p>
        )}

        <div
          ref={reportRef}
          className="overflow-y-auto px-6 py-5"
          style={{ background: '#fff' }}
        >
          <p className="mb-1 text-lg font-semibold text-slate-800">{name}</p>
          <p className="mb-4 text-sm text-slate-500">
            共 {examDetails.length} 次考试记录 · 数据仅供教学分析参考
          </p>

          <div className="mb-6 grid grid-cols-3 gap-3">
            <StatCard label="历史最高分" value={stats.max} accent="blue" />
            <StatCard label="历史最低分" value={stats.min} accent="amber" />
            <StatCard label="历史平均分" value={stats.avg} accent="green" />
          </div>

          <h3 className="mb-2 text-sm font-semibold text-slate-700">总分趋势</h3>
          <div className="mb-8 h-72 w-full rounded-xl border border-slate-100 bg-slate-50/50 p-2">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 12, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="examName"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    interval={0}
                    angle={chartData.length > 4 ? -18 : 0}
                    textAnchor={chartData.length > 4 ? 'end' : 'middle'}
                    height={chartData.length > 4 ? 52 : 30}
                  />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(value) => [`${value} 分`, '总分']}
                    labelFormatter={(label) => String(label)}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#1e6fd9"
                    strokeWidth={2.5}
                    isAnimationActive={false}
                    dot={{ r: 4, fill: '#1e6fd9' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="flex h-full items-center justify-center text-slate-400">
                暂无总分数据
              </p>
            )}
          </div>

          <h3 className="mb-3 text-sm font-semibold text-slate-700">历次考试明细</h3>
          <div className="space-y-4">
            {[...examDetails].reverse().map((exam) => (
              <ExamDetailCard key={exam.examName} exam={exam} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function ExamDetailCard({ exam }) {
  const { examName, score, subjects, [GROUP_YSE]: yse, [GROUP_ZSD]: zsd } = exam

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
      <h4 className="mb-3 font-semibold text-[#1e6fd9]">{examName}</h4>
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <MiniCard label="总分" value={formatScore(score)} highlight />
        <MiniCard label={GROUP_YSE} value={formatScore(yse)} />
        <MiniCard label={GROUP_ZSD} value={formatScore(zsd)} />
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {CORE_SUBJECTS.map((subj) => (
          <MiniCard
            key={subj}
            label={subj}
            value={formatScore(subjects?.[subj])}
          />
        ))}
      </div>
    </div>
  )
}

function MiniCard({ label, value, highlight }) {
  return (
    <div
      className={`rounded-lg border px-2 py-2 text-center ${
        highlight
          ? 'border-[#1e6fd9]/40 bg-[#1e6fd9]/5'
          : 'border-slate-200 bg-white'
      }`}
    >
      <p className="text-xs text-slate-500">{label}</p>
      <p
        className={`mt-0.5 text-lg font-semibold ${
          highlight ? 'text-[#1e6fd9]' : 'text-slate-800'
        }`}
      >
        {value}
      </p>
    </div>
  )
}

function StatCard({ label, value, accent }) {
  const colors = {
    blue: 'border-[#1e6fd9]/30 bg-[#1e6fd9]/5 text-[#1e6fd9]',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  }
  return (
    <div className={`rounded-xl border px-4 py-3 text-center ${colors[accent]}`}>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{formatScore(value)}</p>
    </div>
  )
}
