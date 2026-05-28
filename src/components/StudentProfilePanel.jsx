import { useMemo } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  Radar,
  RadarChart,
  PolarAngleAxis,
  PolarGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CORE_SUBJECTS } from '../utils/subjects'
import { buildStudentRankSeries, getStudentStats } from '../utils/gradeCalculator'

function formatScore(value) {
  return value !== null && value !== undefined && Number.isFinite(Number(value))
    ? value
    : '—'
}

/**
 * 搜索联动的「个人成绩画像」
 * - 雷达图：取最近一次有记录的各科成绩
 * - 折线图：总分趋势
 * - 折线图：名次变化（数值越小越好，所以 Y 轴反转）
 */
export default function StudentProfilePanel({ gradeData, row }) {
  const chartData = useMemo(() => row?.series || [], [row])
  const stats = useMemo(() => getStudentStats(chartData), [chartData])

  const latestDetail = useMemo(() => {
    const details = row?.examDetails || []
    return details.length ? details[details.length - 1] : null
  }, [row])

  const radarData = useMemo(() => {
    const subjects = latestDetail?.subjects || {}
    return CORE_SUBJECTS.map((s) => ({
      subject: s,
      score: Number(subjects[s] ?? 0) || 0,
    }))
  }, [latestDetail])

  const rankSeries = useMemo(() => {
    if (!row?.studentId) return []
    return buildStudentRankSeries(gradeData, row.studentId)
  }, [gradeData, row])

  if (!row) return null

  return (
    <div className="mb-6 rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">个人成绩画像</p>
          <h3 className="mt-0.5 text-xl font-bold text-slate-800">
            {row.name}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            最新考试：{row.latestExamName}（总分 {formatScore(row.latestScore)}）
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <MiniStat label="最高分" value={formatScore(stats.max)} />
          <MiniStat label="最低分" value={formatScore(stats.min)} />
          <MiniStat label="平均分" value={formatScore(stats.avg)} />
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-100 bg-slate-50/40 p-3">
          <p className="mb-2 text-sm font-semibold text-slate-700">
            各科雷达图（最近一次）
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis
                  dataKey="subject"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                />
                <Radar
                  dataKey="score"
                  stroke="#1e6fd9"
                  fill="#1e6fd9"
                  fillOpacity={0.18}
                  isAnimationActive={false}
                />
                <Tooltip
                  formatter={(v) => [`${v} 分`, '成绩']}
                  labelFormatter={(l) => String(l)}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/40 p-3 lg:col-span-2">
          <p className="mb-2 text-sm font-semibold text-slate-700">总分趋势</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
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
                  formatter={(v) => [`${v} 分`, '总分']}
                  labelFormatter={(l) => String(l)}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#1e6fd9"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#1e6fd9' }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/40 p-3">
        <p className="mb-2 text-sm font-semibold text-slate-700">名次变化（越小越好）</p>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rankSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="examName"
                tick={{ fontSize: 11, fill: '#64748b' }}
                interval={0}
                angle={rankSeries.length > 4 ? -18 : 0}
                textAnchor={rankSeries.length > 4 ? 'end' : 'middle'}
                height={rankSeries.length > 4 ? 52 : 30}
              />
              <YAxis
                reversed
                allowDecimals={false}
                tick={{ fontSize: 12, fill: '#64748b' }}
              />
              <Tooltip
                formatter={(v) => [v === null ? '—' : `${v} 名`, '名次']}
                labelFormatter={(l) => String(l)}
              />
              <Line
                type="monotone"
                dataKey="rank"
                stroke="#334155"
                strokeWidth={2}
                dot={{ r: 3, fill: '#334155' }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}

function MiniStat({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center shadow-sm">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-0.5 text-lg font-bold text-slate-800">{value}</p>
    </div>
  )
}

