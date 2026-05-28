import { useCallback, useMemo, useState, useEffect, lazy, Suspense } from 'react'
import ImportGrades from './components/ImportGrades'
import GradeTable from './components/GradeTable'
import ErrorBoundary from './components/ErrorBoundary'
import StudentSearch from './components/StudentSearch'
import StudentProfilePanel from './components/StudentProfilePanel'
import ClassSummaryCards from './components/ClassSummaryCards'
import { loadGradeData, saveGradeData, clearGradeData } from './utils/gradeStorage'
import { mergeImportedGrades, buildDashboardRows } from './utils/gradeCalculator'

/** 懒加载弹窗，避免 jspdf/html2canvas 拖慢首屏、导致白屏 */
const StudentModal = lazy(() => import('./components/StudentModal'))

export default function App() {
  const [gradeData, setGradeData] = useState(() => loadGradeData())
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [focusedStudent, setFocusedStudent] = useState(null)

  useEffect(() => {
    saveGradeData(gradeData)
  }, [gradeData])

  const dashboardRows = useMemo(
    () => buildDashboardRows(gradeData),
    [gradeData],
  )

  /**
   * V3.1：支持一次导入多个文件（parsedList 是 parseGradeExcel 的结果数组）
   */
  const handleImport = useCallback(async (parsedList) => {
    setGradeData((prev) => {
      return (parsedList || []).reduce(
        (acc, parsed) => mergeImportedGrades(acc, parsed),
        prev,
      )
    })
  }, [])

  const handleClear = () => {
    if (!window.confirm('确定清空所有已导入的成绩数据吗？此操作不可恢复。')) {
      return
    }
    clearGradeData()
    setGradeData({ examOrder: [], students: {} })
    setSelectedStudent(null)
    setFocusedStudent(null)
  }

  const tableRows = useMemo(() => {
    // 如果选中了搜索结果，则表格只显示该生，方便老师专注查看
    if (focusedStudent?.studentId) {
      return dashboardRows.filter((r) => r.studentId === focusedStudent.studentId)
    }
    return dashboardRows
  }, [dashboardRows, focusedStudent])

  return (
    <ErrorBoundary>
      <div className="min-h-screen">
        <header className="border-b border-slate-200/80 bg-white/90 shadow-sm backdrop-blur">
          <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-800">
                  学生成绩管理与分析系统
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  班级成绩概览 · 数据保存在本机浏览器
                </p>
              </div>
              {gradeData.examOrder.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-sm text-slate-500 underline-offset-2 hover:text-red-600 hover:underline"
                >
                  清空数据
                </button>
              )}
            </div>
            <div className="mt-5">
              <ImportGrades onImport={handleImport} />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <section>
            <h2 className="mb-4 text-lg font-semibold text-slate-700">
              班级成绩概览
            </h2>
            <div className="mb-4 flex flex-col gap-3">
              <ClassSummaryCards gradeData={gradeData} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                {gradeData.examOrder.length > 0 && (
                  <p className="text-sm text-slate-500">
                    已记录考试（按时间顺序）：{gradeData.examOrder.join(' → ')}
                  </p>
                )}
                <StudentSearch
                  rows={dashboardRows}
                  selectedId={focusedStudent?.studentId || null}
                  onSelect={(row) => setFocusedStudent(row)}
                  onClear={() => setFocusedStudent(null)}
                />
              </div>
            </div>

            {focusedStudent && (
              <StudentProfilePanel gradeData={gradeData} row={focusedStudent} />
            )}
            <GradeTable
              rows={tableRows}
              onStudentClick={(row) => {
                setSelectedStudent(row)
                setFocusedStudent(row)
              }}
            />
          </section>
        </main>

        {selectedStudent && (
          <Suspense
            fallback={
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30">
                <p className="text-white">加载档案…</p>
              </div>
            }
          >
            <StudentModal
              student={selectedStudent}
              onClose={() => setSelectedStudent(null)}
            />
          </Suspense>
        )}
      </div>
    </ErrorBoundary>
  )
}
