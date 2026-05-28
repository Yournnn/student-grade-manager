import { useMemo, useState } from 'react'

function isValidNumber(value) {
  return value !== null && value !== undefined && Number.isFinite(Number(value))
}

/** 带颜色的进退步 / 排名变化展示 */
function DeltaCell({ value, suffix = '' }) {
  if (!isValidNumber(value)) {
    return <span className="text-slate-400">—</span>
  }
  if (value === 0) {
    return <span className="font-medium text-slate-500">持平</span>
  }
  const up = value > 0
  return (
    <span
      className={`inline-flex items-center gap-0.5 font-bold ${
        up ? 'text-emerald-600' : 'text-red-600'
      }`}
    >
      {up ? '↑' : '↓'}
      {Math.abs(value)}
      {suffix}
    </span>
  )
}

function formatScore(value) {
  return isValidNumber(value) ? value : '—'
}

/**
 * 班级成绩概览表格
 */
export default function GradeTable({ rows, onStudentClick }) {
  const [sortKey, setSortKey] = useState('latestScore')
  const [sortDir, setSortDir] = useState('desc')

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const sortedRows = useMemo(() => {
    const copy = [...rows]
    const dir = sortDir === 'asc' ? 1 : -1

    const getSortValue = (row, key) => {
      if (key === 'latestScore') {
        return isValidNumber(row.latestScore) ? row.latestScore : -Infinity
      }
      if (key === 'scoreDelta') {
        return isValidNumber(row.scoreDelta) ? row.scoreDelta : -Infinity
      }
      return -Infinity
    }

    copy.sort(
      (a, b) => (getSortValue(a, sortKey) - getSortValue(b, sortKey)) * dir,
    )
    return copy
  }, [rows, sortKey, sortDir])

  const SortableTh = ({ label, field }) => (
    <th
      scope="col"
      className="cursor-pointer select-none px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 hover:bg-slate-100"
      onClick={() => toggleSort(field)}
    >
      {label}
      {sortKey === field && (
        <span className="ml-1 text-[#1e6fd9]">
          {sortDir === 'asc' ? '▲' : '▼'}
        </span>
      )}
    </th>
  )

  if (!rows.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white/80 px-8 py-16 text-center text-slate-500">
        暂无成绩数据，请先点击上方「导入成绩」上传 Excel 文件
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">
                学生姓名
              </th>
              <SortableTh label="最新考试分数" field="latestScore" />
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">
                上一次考试分数
              </th>
              <SortableTh label="分数进退步" field="scoreDelta" />
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">
                最新排名
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">
                排名变化
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedRows.map((row) => (
              <tr key={row.studentId || row.name} className="hover:bg-slate-50/80">
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onStudentClick(row)}
                    className="font-semibold text-[#1e6fd9] underline-offset-2 hover:underline"
                  >
                    {row.name}
                  </button>
                </td>
                <td className="px-4 py-3 text-slate-800">
                  {isValidNumber(row.latestScore) ? (
                    <span>
                      <span className="font-medium">{row.latestScore}</span>
                      <span className="ml-1 text-xs text-slate-400">
                        ({row.latestExamName})
                      </span>
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {isValidNumber(row.previousScore) ? (
                    <span>
                      {row.previousScore}
                      <span className="ml-1 text-xs text-slate-400">
                        ({row.previousExamName})
                      </span>
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3">
                  <DeltaCell value={row.scoreDelta} suffix=" 分" />
                </td>
                <td className="px-4 py-3 font-medium text-slate-800">
                  {formatScore(row.latestRank)}
                </td>
                <td className="px-4 py-3">
                  <DeltaCell value={row.rankDelta} suffix=" 名" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
