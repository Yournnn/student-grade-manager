/**
 * V3.1：把考试名称转成可排序的时间权重
 * 目标：让「高一 → 高二 → 高三」且「上学期 → 下学期」且「月考/期中/期末」尽量符合常识顺序
 *
 * 说明：
 * - 如果考试名很规范（例如：高一上期中），排序会非常准确
 * - 如果考试名不规范（例如：2025.10 月考），会退化为按文本排序
 */

const GRADE_MAP = {
  高一: 1,
  高二: 2,
  高三: 3,
  高四: 4,
}

const TERM_MAP = {
  上: 1,
  下: 2,
}

// 考试类型权重：越小越靠前
const EXAM_TYPE_ORDER = [
  { re: /第一次月考|一模|一诊|月考/i, w: 1 },
  { re: /第二次月考|二模|二诊/i, w: 2 },
  { re: /第三次月考|三模|三诊/i, w: 3 },
  { re: /期中|mid/i, w: 4 },
  { re: /期末|final/i, w: 5 },
]

export function compareExamNames(a, b) {
  const ka = buildExamSortKey(a)
  const kb = buildExamSortKey(b)
  return compareKey(ka, kb)
}

export function sortExamNames(examNames) {
  return [...examNames].sort(compareExamNames)
}

function buildExamSortKey(name) {
  const n = String(name || '').trim()

  const grade = detectGrade(n)
  const term = detectTerm(n)
  const type = detectExamType(n)

  // 兜底：如果检测不到年级/学期，就把它放到中间段，用文本排序稳定输出
  const safeGrade = grade ?? 99
  const safeTerm = term ?? 99
  const safeType = type ?? 99

  return [safeGrade, safeTerm, safeType, n]
}

function compareKey(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const va = a[i]
    const vb = b[i]
    if (va === vb) continue
    if (typeof va === 'number' && typeof vb === 'number') return va - vb
    return String(va).localeCompare(String(vb), 'zh-CN')
  }
  return 0
}

function detectGrade(text) {
  for (const key of Object.keys(GRADE_MAP)) {
    if (text.includes(key)) return GRADE_MAP[key]
  }
  // 兼容 “高1/高2/高3”
  const m = text.match(/高\s*([1-4])/)
  if (m) return Number(m[1])
  return null
}

function detectTerm(text) {
  // 优先匹配 “上/下” 两个字
  if (text.includes('上')) return TERM_MAP.上
  if (text.includes('下')) return TERM_MAP.下
  return null
}

function detectExamType(text) {
  for (const item of EXAM_TYPE_ORDER) {
    if (item.re.test(text)) return item.w
  }
  return null
}

