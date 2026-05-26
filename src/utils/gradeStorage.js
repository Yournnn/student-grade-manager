import { normalizeExamRecord } from './normalizeExam'

const STORAGE_KEY = 'student-grade-manager-data'

export function loadGradeData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createEmptyData()
    const parsed = JSON.parse(raw)
    const examOrder = Array.isArray(parsed.examOrder)
      ? parsed.examOrder.map((e) => String(e))
      : []
    const students =
      parsed.students && typeof parsed.students === 'object'
        ? parsed.students
        : {}

    Object.values(students).forEach((student) => {
      if (!student.exams) student.exams = []
      student.exams = student.exams
        .map(normalizeExamRecord)
        .filter(Boolean)
    })

    return { examOrder, students }
  } catch {
    return createEmptyData()
  }
}

export function saveGradeData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function clearGradeData() {
  localStorage.removeItem(STORAGE_KEY)
}

function createEmptyData() {
  return { examOrder: [], students: {} }
}
