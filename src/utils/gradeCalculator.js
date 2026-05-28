import {
  CORE_SUBJECTS,
  GROUP_YSE,
  GROUP_ZSD,
  buildExamDetail,
} from './subjects'
import { normalizeExamRecord, toSafeNumber } from './normalizeExam'
import { sortExamNames } from './examOrder'

export { toSafeNumber, normalizeExamRecord }

/**
 * V3.1 合并：支持多文件 + 学号合并
 * imported.rows: { id?: string|null, name: string, exams: { [sheet名]: examDetail } }
 */
export function mergeImportedGrades(existing, imported) {
  let examOrder = [...(existing.examOrder || [])]
  const students = JSON.parse(JSON.stringify(existing.students || {}))

  imported.examNames.forEach((exam) => {
    const key = String(exam).trim()
    if (key && !examOrder.includes(key)) examOrder.push(key)
  })
  // V3.1：把考试时间线强制整理成“从早到晚”的正序
  examOrder = sortExamNames(examOrder)

  imported.rows.forEach(({ id, name, exams }) => {
    const studentId = String(id || name).trim()
    const studentName = String(name || id).trim()
    if (!studentId || !studentName) return

    if (!students[studentId]) {
      students[studentId] = { id: studentId, name: studentName, exams: [] }
    } else {
      // 以最新导入的名字为准（老师可能修正了错别字）
      students[studentId].name = studentName || students[studentId].name
    }

    const recordByExam = {}
    ;(students[studentId].exams || []).forEach((e) => {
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

    students[studentId].exams = examOrder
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

  Object.entries(students).forEach(([studentId, student]) => {
    const record = (student.exams || [])
      .map(normalizeExamRecord)
      .find((e) => e && e.examName === key && e.score !== null)
    if (record) list.push({ studentId, score: record.score })
  })

  list.sort((a, b) => b.score - a.score)

  const rankMap = new Map()
  let rank = 1
  for (let i = 0; i < list.length; i++) {
    if (i > 0 && list[i].score < list[i - 1].score) rank = i + 1
    rankMap.set(list[i].studentId, rank)
  }
  return rankMap
}

export function buildDashboardRows(gradeData) {
  const { examOrder = [], students = {} } = gradeData
  const studentIds = Object.keys(students)
  if (!studentIds.length || !examOrder.length) return []

  const latestExamName = examOrder[examOrder.length - 1]
  const previousExamName =
    examOrder.length >= 2 ? examOrder[examOrder.length - 2] : null

  const latestRanks = latestExamName
    ? computeRankForExam(students, latestExamName)
    : new Map()
  const previousRanks = previousExamName
    ? computeRankForExam(students, previousExamName)
    : new Map()

  return studentIds.map((studentId) => {
    const student = students[studentId]
    const series = getStudentExamSeries(student, examOrder)
    const examDetails = getStudentExamDetails(student, examOrder)
    const latest = series.length > 0 ? series[series.length - 1] : null
    const previous = series.length >= 2 ? series[series.length - 2] : null

    const latestScore = latest?.score ?? null
    const previousScore = previous?.score ?? null

    let scoreDelta = null
    if (latestScore !== null && previousScore !== null) {
      scoreDelta = latestScore - previousScore
      if (!Number.isFinite(scoreDelta)) scoreDelta = null
    }

    const latestRank = latestRanks.get(studentId) ?? null
    const previousRank = previousRanks.get(studentId) ?? null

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
      studentId,
      name: student?.name ?? String(studentId),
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

/**
 * 计算某个学生的「每次考试名次」走势（用于个人画像里的名次变化图）
 */
export function buildStudentRankSeries(gradeData, studentId) {
  const { examOrder = [], students = {} } = gradeData
  const id = String(studentId)
  if (!examOrder.length || !students[id]) return []

  return examOrder.map((examName) => {
    const ranks = computeRankForExam(students, examName)
    return {
      examName: String(examName),
      rank: ranks.get(id) ?? null,
    }
  })
}

/**
 * 班级总览卡片：基于最新一次考试的总分统计（平均分/最高分/及格率）
 */
export function buildClassSummary(gradeData, passLine = 60) {
  const { examOrder = [], students = {} } = gradeData
  const latestExamName = examOrder[examOrder.length - 1]
  if (!latestExamName) {
    return { latestExamName: null, avg: null, max: null, passRate: null }
  }

  const scores = []
  Object.values(students).forEach((student) => {
    const record = (student.exams || [])
      .map(normalizeExamRecord)
      .find((e) => e && e.examName === latestExamName && e.score !== null)
    if (record) scores.push(record.score)
  })

  if (!scores.length) {
    return { latestExamName, avg: null, max: null, passRate: null }
  }

  const max = Math.max(...scores)
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length
  const passCount = scores.filter((s) => s >= passLine).length
  const passRate = Math.round((passCount / scores.length) * 1000) / 10 // 1 位小数

  return {
    latestExamName,
    avg: Math.round(avg * 10) / 10,
    max,
    passRate,
  }
}
