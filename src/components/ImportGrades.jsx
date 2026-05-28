import { useRef, useState } from 'react'
import { parseGradeExcel } from '../utils/excelParser'

/**
 * 顶部「导入成绩」+ 全屏 Loading（大文件解析时防止误以为卡死）
 */
export default function ImportGrades({ onImport, disabled }) {
  const inputRef = useRef(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [progressText, setProgressText] = useState('')

  const handleFile = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return

    const bad = files.find((f) => {
      const ext = f.name.split('.').pop()?.toLowerCase()
      return !['xlsx', 'xls'].includes(ext)
    })
    if (bad) {
      setMessage({
        type: 'error',
        text: `文件「${bad.name}」格式不支持，仅支持 .xlsx 或 .xls`,
      })
      return
    }

    setLoading(true)
    setMessage({ type: '', text: '' })
    setProgressText('')

    // 让 Loading 先渲染一帧，再执行较重的解析
    await new Promise((r) => requestAnimationFrame(() => r()))

    try {
      // 多文件解析：逐个解析，避免一次性卡死
      const parsedList = []
      for (let i = 0; i < files.length; i++) {
        setProgressText(`正在解析：${i + 1}/${files.length}（${files[i].name}）`)
        const parsed = await parseGradeExcel(files[i])
        parsedList.push(parsed)
      }

      await onImport(parsedList)
      setMessage({
        type: 'success',
        text: `导入成功：共 ${files.length} 个文件（已合并分析）`,
      })
    } catch (err) {
      setMessage({ type: 'error', text: err.message || '导入失败' })
    } finally {
      setLoading(false)
      setProgressText('')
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
            {progressText || '文件较大时可能需要几秒钟'}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls"
          multiple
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
          支持一次选多个文件；每个文件可含多 Sheet（Sheet 名=考试名，表内需有「姓名」或「学号」列）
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
