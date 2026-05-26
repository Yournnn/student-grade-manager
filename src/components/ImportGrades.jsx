import { useRef, useState } from 'react'
import { parseGradeExcel } from '../utils/excelParser'

/**
 * 顶部「导入成绩」+ 全屏 Loading（大文件解析时防止误以为卡死）
 */
export default function ImportGrades({ onImport, disabled }) {
  const inputRef = useRef(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const ext = file.name.split('.').pop()?.toLowerCase()
    if (!['xlsx', 'xls'].includes(ext)) {
      setMessage({ type: 'error', text: '仅支持 .xlsx 或 .xls 格式' })
      return
    }

    setLoading(true)
    setMessage({ type: '', text: '' })

    // 让 Loading 先渲染一帧，再执行较重的解析
    await new Promise((r) => requestAnimationFrame(() => r()))

    try {
      const parsed = await parseGradeExcel(file)
      await onImport(parsed)
      setMessage({
        type: 'success',
        text: `导入成功：${parsed.rows.length} 名学生，${parsed.examNames.length} 次考试（含各科明细）`,
      })
    } catch (err) {
      setMessage({ type: 'error', text: err.message || '导入失败' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {loading && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-900/50 backdrop-blur-sm"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/30 border-t-white" />
          <p className="mt-4 text-lg font-medium text-white">
            正在解析 Excel，请稍候…
          </p>
          <p className="mt-2 text-sm text-slate-200">
            文件较大时可能需要几秒钟
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={handleFile}
        />
        <button
          type="button"
          disabled={disabled || loading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1e6fd9] px-5 py-2.5 text-sm font-medium text-white shadow-md transition hover:bg-[#1558b8] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? '解析中…' : '导入成绩'}
        </button>
        <span className="text-sm text-slate-500">
          支持多 Sheet：每个工作表名称即考试名，表内需有「姓名」列
        </span>
        {message.text && (
          <p
            className={`w-full text-sm ${
              message.type === 'error' ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {message.text}
          </p>
        )}
      </div>
    </>
  )
}
