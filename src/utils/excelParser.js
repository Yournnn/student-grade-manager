import * as XLSX from 'xlsx'
import { CORE_SUBJECTS, buildExamDetail } from './subjects'

const NAME_HEADERS = ['姓名', '学生姓名', '名字', 'name', 'student']
const ID_HEADERS = ['学号', '学生学号', 'id', 'studentid', 'student_id']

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
        /**
         * 学生合并键：优先学号，其次姓名
         * Map<studentKey, { id: string|null, name: string, exams: Record<examName, detail> }>
         */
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
          sheetRows.forEach(({ id, name, detail }) => {
            const studentKey = String(id || name).trim()
            if (!studentKey) return

            if (!studentMap.has(studentKey)) {
              studentMap.set(studentKey, {
                id: id ? String(id) : null,
                name: String(name),
                exams: {},
              })
            } else {
              // 如果之前没有学号，这次有学号，用学号补齐（不改变 key）
              const cur = studentMap.get(studentKey)
              if (!cur.id && id) cur.id = String(id)
              // 若之前名字为空或更短，这里用更“像名字”的值覆盖
              if (!cur.name && name) cur.name = String(name)
            }

            studentMap.get(studentKey).exams[examName] = detail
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

        const rows = [...studentMap.values()].map((s) => ({
          id: s.id,
          name: s.name,
          exams: s.exams,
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
 * @returns {{ id: string|null, name: string, detail: object }[]}
 */
function parseOneSheet(matrix) {
  if (!matrix?.length) return []

  const headerInfo = findHeaderRow(matrix)
  if (!headerInfo) return []

  const {
    headerRowIndex,
    nameColIndex,
    idColIndex,
    totalColIndex,
    subjectCols,
    headers,
  } =
    headerInfo
  const result = []

  for (let i = headerRowIndex + 1; i < matrix.length; i++) {
    const row = matrix[i]
    if (!row || row.length === 0) continue

    const id =
      idColIndex >= 0 ? String(row[idColIndex] ?? '').trim() : null
    const name = String(row[nameColIndex] ?? '').trim()
    if ((!id && !name) || isSummaryRow(name)) continue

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

    result.push({ id: id || null, name: name || id, detail })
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

    const idColIndex = headers.findIndex((h) => isIdHeader(h))
    const subjectCols = mapSubjectColumns(headers, nameColIndex)
    const totalColIndex = findTotalColumn(headers, nameColIndex)

    const hasSubjects = Object.values(subjectCols).some((i) => i >= 0)
    if (totalColIndex < 0 && !hasSubjects) continue

    return {
      headerRowIndex: rowIdx,
      nameColIndex,
      idColIndex,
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

function isIdHeader(header) {
  const h = normalizeHeader(header)
  if (!h) return false
  return ID_HEADERS.some(
    (key) => h === normalizeHeader(key) || h.includes('学号') || h === 'id',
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
