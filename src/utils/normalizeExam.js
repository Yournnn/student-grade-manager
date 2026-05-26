import {
  CORE_SUBJECTS,
  GROUP_YSE,
  GROUP_ZSD,
  buildExamDetail,
} from './subjects'

export function toSafeNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

/** 统一单场考试记录（兼容 V1/V2 仅含 score 的旧数据） */
export function normalizeExamRecord(record) {
  const examName = String(record?.examName ?? record?.name ?? '').trim()
  if (!examName) return null

  const subjects = {}
  CORE_SUBJECTS.forEach((s) => {
    const raw = record?.subjects?.[s] ?? record?.[s]
    subjects[s] = toSafeNumber(raw)
  })

  const built = buildExamDetail({
    score: toSafeNumber(record?.score),
    subjects,
  })

  if (record?.[GROUP_YSE] != null) {
    built[GROUP_YSE] = toSafeNumber(record[GROUP_YSE]) ?? built[GROUP_YSE]
  }
  if (record?.[GROUP_ZSD] != null) {
    built[GROUP_ZSD] = toSafeNumber(record[GROUP_ZSD]) ?? built[GROUP_ZSD]
  }

  return { examName, ...built }
}
