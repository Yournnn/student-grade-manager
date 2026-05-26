import * as XLSX from 'xlsx'
import { CORE_SUBJECTS, buildExamDetail } from './subjects'

const NAME_HEADERS = ['姓名', '学生姓名', '名字', 'name', 'student']

const TOTAL_HEADER_KEYWORDS = [
  '总分',
  '总成绩',
  '合计',
  '总得分',
]

/**
 * 解析 Excel（V3：多 Sheet + 各科成绩 + 分组总分）
 * 每个 Sheet 名 = 考试名；提取总分与六科，并计算语数英/政史地总分
 */
export function parseGradeExcel(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result)
        const workbook = XLSX.read(data, { type: 'array' })

        if (!workbook.SheetNames.length) {
          reject(new Error('Excel 中没有工作表'))
          return
        }

        const examNames = []
        /** name -> examName -> examDetail */
        const studentMap = new Map()

        workbook.SheetNames.forEach((sheetName) => {
          const examName = String(sheetName).trim()
          if (!examName || examName.startsWith('__')) return

          const sheet = workbook.Sheets[sheetName]
          const matrix = XLSX.utils.sheet_to_json(sheet, {
            header: 1,
            defval: '',
            raw: false,
          })

          const sheetRows = parseOneSheet(matrix)
          if (!sheetRows.length) return

          examNames.push(examName)
          sheetRows.forEach(({ name, detail }) => {
            if (!studentMap.has(name)) studentMap.set(name, {})
            studentMap.get(name)[examName] = detail
          })
        })

        if (!examNames.length) {
          reject(
            new Error(
              '未能从任何工作表中解析出成绩，请确认每个 Sheet 含有「姓名」列',
            ),
          )
          return
        }

        const rows = [...studentMap.entries()].map(([name, exams]) => ({
          name,
          exams,
        }))

        if (!rows.length) {
          reject(new Error('没有有效的学生数据'))
          return
        }

        resolve({ examNames, rows })
      } catch (err) {
        reject(new Error('解析 Excel 失败：' + (err.message || '未知错误')))
      }
    }

    reader.onerror = () => reject(new Error('读取文件失败'))
    reader.readAsArrayBuffer(file)
  })
}

/**
 * @returns {{ name: string, detail: object }[]}
 */
function parseOneSheet(matrix) {
  if (!matrix?.length) return []

  const headerInfo = findHeaderRow(matrix)
  if (!headerInfo) return []

  const { headerRowIndex, nameColIndex, totalColIndex, subjectCols, headers } =
    headerInfo
  const result = []

  for (let i = headerRowIndex + 1; i < matrix.length; i++) {
    const row = matrix[i]
    if (!row || row.length === 0) continue

    const name = String(row[nameColIndex] ?? '').trim()
    if (!name || isSummaryRow(name)) continue

    const subjects = {}
    CORE_SUBJECTS.forEach((subj) => {
      const colIdx = subjectCols[subj]
      subjects[subj] =
        colIdx >= 0 ? parseScore(row[colIdx]) : null
    })

    let score =
      totalColIndex >= 0 ? parseScore(row[totalColIndex]) : null

    if (score === null) {
      const subjectValues = Object.values(subjects).filter((v) => v !== null)
      if (subjectValues.length > 0) {
        score = subjectValues.reduce((a, b) => a + b, 0)
      } else {
        score = findFallbackTotal(row, nameColIndex, headers, subjectCols)
      }
    }

    const detail = buildExamDetail({ score, subjects })
    if (detail.score === null && !hasAnySubject(detail.subjects)) continue

    result.push({ name, detail })
  }

  return result
}

function hasAnySubject(subjects) {
  return CORE_SUBJECTS.some((s) => subjects[s] !== null)
}

function findHeaderRow(matrix) {
  const maxScan = Math.min(15, matrix.length)

  for (let rowIdx = 0; rowIdx < maxScan; rowIdx++) {
    const row = matrix[rowIdx]
    if (!row?.length) continue

    const headers = row.map((cell) => String(cell ?? '').trim())
    const nameColIndex = headers.findIndex((h) => isNameHeader(h))
    if (nameColIndex < 0) continue

    const subjectCols = mapSubjectColumns(headers, nameColIndex)
    const totalColIndex = findTotalColumn(headers, nameColIndex)

    const hasSubjects = Object.values(subjectCols).some((i) => i >= 0)
    if (totalColIndex < 0 && !hasSubjects) continue

    return {
      headerRowIndex: rowIdx,
      nameColIndex,
      totalColIndex,
      subjectCols,
      headers,
    }
  }

  return null
}

function mapSubjectColumns(headers, nameColIndex) {
  const normalized = headers.map(normalizeHeader)
  const cols = {}
  CORE_SUBJECTS.forEach((subj) => {
    const key = normalizeHeader(subj)
    const idx = normalized.findIndex(
      (h, i) => i !== nameColIndex && h.includes(key),
    )
    cols[subj] = idx
  })
  return cols
}

function findTotalColumn(headers, nameColIndex) {
  const normalized = headers.map(normalizeHeader)
  for (const keyword of TOTAL_HEADER_KEYWORDS) {
    const key = normalizeHeader(keyword)
    const idx = normalized.findIndex(
      (h, i) =>
        i !== nameColIndex &&
        h.includes(key) &&
        !CORE_SUBJECTS.some((s) => h === normalizeHeader(s)),
    )
    if (idx >= 0) return idx
  }
  return -1
}

function findFallbackTotal(row, nameColIndex, headers, subjectCols) {
  const usedCols = new Set([
    nameColIndex,
    ...Object.values(subjectCols).filter((i) => i >= 0),
  ])
  for (let i = 0; i < row.length; i++) {
    if (usedCols.has(i)) continue
    const header = normalizeHeader(headers[i] || '')
    if (
      header &&
      (isNameHeader(header) ||
        header.includes('学号') ||
        header.includes('班级') ||
        header.includes('排名') ||
        header.includes('序号'))
    ) {
      continue
    }
    const score = parseScore(row[i])
    if (score !== null) return score
  }
  return null
}

function isNameHeader(header) {
  const h = normalizeHeader(header)
  if (!h) return false
  return NAME_HEADERS.some(
    (key) => h === normalizeHeader(key) || h.includes('姓名') || h === 'name',
  )
}

function normalizeHeader(text) {
  return String(text ?? '')
    .trim()
    .replace(/\s+/g, '')
    .toLowerCase()
}

function isSummaryRow(name) {
  return /合计|平均|总计|小计|全班/.test(name)
}

export function parseScore(value) {
  if (value === '' || value === null || value === undefined) return null
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  const str = String(value).trim()
  if (!str || str === '-' || str === '—') return null
  const num = Number(str.replace(/[^\d.-]/g, ''))
  return Number.isFinite(num) ? num : null
}
