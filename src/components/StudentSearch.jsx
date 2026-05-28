import { useMemo, useState } from 'react'

/**
 * 学生姓名快速搜索框
 * - 输入实时模糊匹配
 * - 点击结果：选中该生，用于联动展示个人画像
 */
export default function StudentSearch({ rows, onSelect, onClear, selectedId }) {
  const [q, setQ] = useState('')

  const matches = useMemo(() => {
    const query = q.trim()
    if (!query) return []
    const lower = query.toLowerCase()
    return rows
      .filter((r) => String(r.name).toLowerCase().includes(lower))
      .slice(0, 10)
  }, [rows, q])

  return (
    <div className="relative w-full max-w-xl">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="快速搜索学生姓名…（支持模糊匹配）"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 shadow-sm outline-none ring-0 placeholder:text-slate-400 focus:border-slate-300 focus:shadow"
          />
          {q && matches.length > 0 && (
            <div className="absolute left-0 right-0 top-[44px] z-20 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
              {matches.map((m) => (
                <button
                  key={m.studentId}
                  type="button"
                  onClick={() => {
                    onSelect(m)
                    setQ('')
                  }}
                  className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <span className="font-medium text-slate-800">{m.name}</span>
                  <span className="text-xs text-slate-400">
                    {m.latestExamName !== '—' ? m.latestExamName : '无最新考试'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {(selectedId || q) && (
          <button
            type="button"
            onClick={() => {
              setQ('')
              onClear()
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 shadow-sm hover:bg-slate-50"
          >
            清除
          </button>
        )}
      </div>
    </div>
  )
}

