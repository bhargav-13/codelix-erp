import { jsPDF } from 'jspdf';
import type { PayrollRunLine } from '../../data/hr';

// jsPDF's built-in fonts have no rupee glyph, so amounts use "Rs."
const rs = (n?: number | null) => `Rs. ${Math.round(n || 0).toLocaleString('en-IN')}`;
const days = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 1 });

/** One employee's salary slip for a month, as an A5 PDF generated in the browser. */
export function downloadPayslip(
  line: PayrollRunLine, month: string, monthLabel: string,
  company: { name: string; tagline?: string; accent?: string },
  finalisedAt?: string,
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const W = doc.internal.pageSize.getWidth();
  const M = 10;
  const accent = company.accent || '#4f46e5';

  doc.setFillColor(accent);
  doc.rect(0, 0, W, 24, 'F');
  doc.setTextColor('#ffffff');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(company.name, M, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  if (company.tagline) doc.text(company.tagline, M, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('SALARY SLIP', W - M, 11, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(monthLabel, W - M, 17, { align: 'right' });

  let y = 33;
  const label = (t: string, x: number, yy: number) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor('#6b7280'); doc.text(t.toUpperCase(), x, yy); };
  const value = (t: string, x: number, yy: number, bold = true) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(10); doc.setTextColor('#111827'); doc.text(t, x, yy); };
  const half = W / 2 + 4;

  label('Employee', M, y); label('Employee code', half, y);
  value(line.name, M, y + 5); value(line.code, half, y + 5);
  y += 13;
  label('Department', M, y); label('Designation', half, y);
  value(line.department || '-', M, y + 5, false); value(line.designation || '-', half, y + 5, false);
  y += 14;

  // Attendance
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor('#111827'); doc.text('Attendance', M, y); y += 5;
  const cells: [string, number][] = [
    ['Present', line.present + line.late], ['Half day', line.halfDays], ['Leave', line.leave],
    ['Week off', line.weekOff], ['Absent', line.absent], ['Payable', line.payableDays],
  ];
  const cw = (W - 2 * M) / cells.length;
  doc.setFillColor('#f1f3f5'); doc.rect(M, y, W - 2 * M, 13, 'F');
  cells.forEach(([l, v], i) => {
    const cx = M + cw * i + cw / 2;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor('#6b7280'); doc.text(l.toUpperCase(), cx, y + 4.5, { align: 'center' });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor('#111827'); doc.text(days(v), cx, y + 10, { align: 'center' });
  });
  y += 21;

  const section = (title: string, rows: [string, number][], total: [string, number]) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor('#111827'); doc.text(title, M, y); y += 6;
    for (const [l, v] of rows) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor('#374151');
      doc.text(l, M + 2, y); doc.text(rs(v), W - M - 2, y, { align: 'right' });
      y += 6;
    }
    doc.setDrawColor('#e5e7eb'); doc.line(M, y - 3, W - M, y - 3);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor('#111827');
    doc.text(total[0], M + 2, y + 1.5); doc.text(rs(total[1]), W - M - 2, y + 1.5, { align: 'right' });
    y += 10;
  };
  section('Earnings', [['Monthly salary', line.monthlySalary]], ['Earned for payable days', line.gross]);
  const deductions = line.pf + line.esic + line.pt;
  section('Deductions', [['Provident fund', line.pf], ['ESIC', line.esic], ['Professional tax', line.pt]], ['Total deductions', deductions]);

  doc.setFillColor('#eef2ff'); doc.rect(M, y - 3, W - 2 * M, 11, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(accent);
  doc.text('Net pay', M + 3, y + 4); doc.text(rs(line.net), W - M - 3, y + 4, { align: 'right' });
  y += 18;

  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor('#6b7280');
  const stamp = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  doc.text(
    finalisedAt ? `Payroll finalised on ${stamp(finalisedAt)}.` : 'Draft: this month is not finalised, figures can still change.',
    M, y,
  );
  doc.text(`Printed ${stamp(new Date().toISOString())}. Computer generated, no signature needed.`, M, y + 4.5);

  doc.save(`payslip-${line.code}-${month}.pdf`);
}
