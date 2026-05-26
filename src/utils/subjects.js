/** V3：需解析与展示的核心科目 */
export const CORE_SUBJECTS = ['语文', '数学', '英语', '政治', '历史', '地理']

export const GROUP_YSE = '语数英总分'
export const GROUP_ZSD = '政史地总分'

const YSE_KEYS = ['语文', '数学', '英语']
const ZSD_KEYS = ['政治', '历史', '地理']

/**
 * 分组总分：该组内任一有分数的科目存在时，缺考科目按 0 计入；整组都无则 null
 */
export function computeGroupTotals(subjects) {
  return {
    [GROUP_YSE]: sumGroup(subjects, YSE_KEYS),
    [GROUP_ZSD]: sumGroup(subjects, ZSD_KEYS),
  }
}

function sumGroup(subjects, keys) {
  const hasAny = keys.some((key) => {
    const v = subjects[key]
    return v !== null && v !== undefined && Number.isFinite(v)
  })
  if (!hasAny) return null

  return keys.reduce((sum, key) => {
    const v = subjects[key]
    return sum + (Number.isFinite(v) ? v : 0)
  }, 0)
}

/** 构建单场考试的完整记录 */
export function buildExamDetail({ score, subjects }) {
  const normalized = {}
  CORE_SUBJECTS.forEach((s) => {
    const v = subjects?.[s]
    normalized[s] =
      v === null || v === undefined || !Number.isFinite(Number(v))
        ? null
        : Number(v)
  })
  const groups = computeGroupTotals(normalized)
  return {
    score: score !== null && Number.isFinite(score) ? score : null,
    subjects: normalized,
    [GROUP_YSE]: groups[GROUP_YSE],
    [GROUP_ZSD]: groups[GROUP_ZSD],
  }
}
