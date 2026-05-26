import {
  CORE_SUBJECTS,
  GROUP_YSE,
  GROUP_ZSD,
  buildExamDetail,
} from './subjects'
import { normalizeExamRecord, toSafeNumber } from './normalizeExam'

export { toSafeNumber, normalizeExamRecord }

/**
 * V3 合并：rows 为 { name, exams: { [sheet名]: examDetail } }
 */
export function mergeImportedGrades(existing, imported) {
  const examOrder = [...(existing.examOrder || [])]
  const students = JSON.parse(JSON.stringify(existing.students || {}))

  imported.examNames.forEach((exam) => {
    const key = String(exam).trim()
    if (key && !examOrder.includes(key)) examOrder.push(key)
  })

  imported.rows.forEach(({ name, exams }) => {
    const studentName = String(name).trim()
    if (!studentName) return

    if (!students[studentName]) {
      students[studentName] = { exams: [] }
    }

    const recordByExam = {}
    ;(students[studentName].exams || []).forEach((e) => {
      const norm = normalizeExamRecord(e)
      if (norm) recordByExam[norm.examName] = norm
    })

    Object.entries(exams || {}).forEach(([examName, detail]) => {
      const key = String(examName).trim()
      if (!key) return
      const merged = buildExamDetail({
        score: toSafeNumber(detail?.score),
        subjects: detail?.subjects || {},
      })
      if (detail?.[GROUP_YSE] != null) {
        merged[GROUP_YSE] = toSafeNumber(detail[GROUP_YSE])
      }
      if (detail?.[GROUP_ZSD] != null) {
        merged[GROUP_ZSD] = toSafeNumber(detail[GROUP_ZSD])
      }
      recordByExam[key] = { examName: key, ...merged }
    })

    students[studentName].exams = examOrder
      .filter((exam) => recordByExam[exam])
      .map((exam) => {
        const { examName, ...rest } = recordByExam[exam]
        return { examName, ...rest }
      })
  })

  return { examOrder, students }
}

export function getStudentExamSeries(student, examOrder) {
  if (!student?.exams?.length || !examOrder?.length) return []

  const orderIndex = Object.fromEntries(
    examOrder.map((name, i) => [String(name), i]),
  )

  return student.exams
    .map(normalizeExamRecord)
    .filter((e) => e && e.score !== null)
    .sort(
      (a, b) =>
        (orderIndex[a.examName] ?? 9999) - (orderIndex[b.examName] ?? 9999),
    )
}

export function getStudentExamDetails(student, examOrder) {
  if (!student?.exams?.length || !examOrder?.length) return []

  const orderIndex = Object.fromEntries(
    examOrder.map((name, i) => [String(name), i]),
  )

  return student.exams
    .map(normalizeExamRecord)
    .filter((e) => e && (e.score !== null || hasAnySubject(e.subjects)))
    .sort(
      (a, b) =>
        (orderIndex[a.examName] ?? 9999) - (orderIndex[b.examName] ?? 9999),
    )
}

function hasAnySubject(subjects) {
  return CORE_SUBJECTS.some((s) => subjects?.[s] !== null)
}

export function computeRankForExam(students, examName) {
  const key = String(examName)
  const list = []

  Object.entries(students).forEach(([name, student]) => {
    const record = (student.exams || [])
      .map(normalizeExamRecord)
      .find((e) => e && e.examName === key && e.score !== null)
    if (record) list.push({ name, score: record.score })
  })

  list.sort((a, b) => b.score - a.score)

  const rankMap = new Map()
  let rank = 1
  for (let i = 0; i < list.length; i++) {
    if (i > 0 && list[i].score < list[i - 1].score) rank = i + 1
    rankMap.set(list[i].name, rank)
  }
  return rankMap
}

export function buildDashboardRows(gradeData) {
  const { examOrder = [], students = {} } = gradeData
  const names = Object.keys(students)
  if (!names.length || !examOrder.length) return []

  const latestExamName = examOrder[examOrder.length - 1]
  const previousExamName =
    examOrder.length >= 2 ? examOrder[examOrder.length - 2] : null

  const latestRanks = latestExamName
    ? computeRankForExam(students, latestExamName)
    : new Map()
  const previousRanks = previousExamName
    ? computeRankForExam(students, previousExamName)
    : new Map()

  return names.map((name) => {
    const series = getStudentExamSeries(students[name], examOrder)
    const examDetails = getStudentExamDetails(students[name], examOrder)
    const latest = series.length > 0 ? series[series.length - 1] : null
    const previous = series.length >= 2 ? series[series.length - 2] : null

    const latestScore = latest?.score ?? null
    const previousScore = previous?.score ?? null

    let scoreDelta = null
    if (latestScore !== null && previousScore !== null) {
      scoreDelta = latestScore - previousScore
      if (!Number.isFinite(scoreDelta)) scoreDelta = null
    }

    const latestRank = latestRanks.get(name) ?? null
    const previousRank = previousRanks.get(name) ?? null

    let rankDelta = null
    if (
      latestRank !== null &&
      previousRank !== null &&
      Number.isFinite(latestRank) &&
      Number.isFinite(previousRank)
    ) {
      rankDelta = previousRank - latestRank
    }

    return {
      name,
      latestExamName: latest?.examName ?? '—',
      latestScore,
      previousExamName: previous?.examName ?? '—',
      previousScore,
      scoreDelta,
      latestRank,
      rankDelta,
      series: series.map((e) => ({
        examName: e.examName,
        score: e.score,
      })),
      examDetails,
    }
  })
}

export function getStudentStats(series) {
  const scores = (series || [])
    .map((e) => toSafeNumber(e.score))
    .filter((s) => s !== null)

  if (!scores.length) return { max: null, min: null, avg: null }

  const max = Math.max(...scores)
  const min = Math.min(...scores)
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length
  return { max, min, avg: Math.round(avg * 10) / 10 }
}
