import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'

const A4_WIDTH_MM = 210
const A4_HEIGHT_MM = 297

/**
 * 将弹窗内容区域截图为 A4 PDF 并下载
 * @param {HTMLElement} element - 可滚动的报告容器
 * @param {string} studentName
 */
export async function exportStudentReportPdf(element, studentName) {
  if (!element) throw new Error('无法找到报告内容')

  await new Promise((r) => setTimeout(r, 400))

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    windowWidth: element.scrollWidth,
    windowHeight: element.scrollHeight,
  })

  const imgData = canvas.toDataURL('image/png')
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = A4_WIDTH_MM
  const pageHeight = A4_HEIGHT_MM
  const margin = 10
  const contentWidth = pageWidth - margin * 2
  const imgHeightMm = (canvas.height * contentWidth) / canvas.width

  let heightLeft = imgHeightMm
  let position = margin

  pdf.addImage(imgData, 'PNG', margin, position, contentWidth, imgHeightMm)
  heightLeft -= pageHeight - margin * 2

  while (heightLeft > 0) {
    pdf.addPage()
    position = margin - (imgHeightMm - heightLeft)
    pdf.addImage(imgData, 'PNG', margin, position, contentWidth, imgHeightMm)
    heightLeft -= pageHeight - margin * 2
  }

  const safeName = String(studentName).replace(/[/\\?%*:|"<>]/g, '_')
  pdf.save(`${safeName}_历次成绩分析报告.pdf`)
}
