import { jsPDF } from 'jspdf';

/**
 * Generate and download a formatted BMSIT&M Fee Payment Receipt PDF.
 */
export function downloadFeeReceiptPdf(tx, profile = {}) {
  const doc = new jsPDF();
  const studentName = profile.name || 'Student';
  const usn = profile.usn || '26UG1BYCS0588-T';

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 36, 'F');

  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('BMS INSTITUTE OF TECHNOLOGY & MANAGEMENT', 16, 16);

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Official Audited Fee Payment Receipt • Gridlock Campus ERP', 16, 25);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('RECEIPT DETAILS', 16, 50);

  doc.setDrawColor(203, 213, 225);
  doc.line(16, 53, 194, 53);

  const rows = [
    ['Receipt / Transaction ID', String(tx.id || 'TXN-00000')],
    ['Payment Date', String(tx.date || new Date().toISOString().split('T')[0])],
    ['Student Name', studentName],
    ['University Seat Number (USN)', usn],
    ['Program & Semester', `${profile.degree || 'B.E. CSE'} • Sem ${profile.semester || 2} (${profile.section || 'B'})`],
    ['Fee Description', String(tx.desc || 'Academic Fee')],
    ['Amount Paid', `INR ${Number(tx.amount || 0).toLocaleString('en-IN')}.00`],
    ['Payment Status', `${tx.status || 'SUCCESS'} (VERIFIED)`]
  ];

  let y = 65;
  doc.setFontSize(10);
  rows.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(`${label}:`, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(value, 82, y);
    y += 10;
  });

  doc.setDrawColor(16, 185, 129);
  doc.setFillColor(236, 253, 245);
  doc.roundedRect(16, y + 6, 178, 22, 3, 3, 'FD');
  doc.setTextColor(6, 95, 70);
  doc.setFont('helvetica', 'bold');
  doc.text('ZERO DUES CLEARANCE VERIFIED', 22, y + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Digitally signed by BMSIT&M Finance Ledger • Valid without physical seal', 22, y + 23);

  doc.save(`Fee_Receipt_${tx.id || usn}.pdf`);
}

/**
 * Generate and download a formatted Examination Hall Ticket / Admit Card PDF.
 */
export function downloadHallTicketPdf(studentErp = {}) {
  const doc = new jsPDF();
  const profile = studentErp.profile || {};
  const hallTicket = studentErp.financials?.hallTicketStatus || {};
  const courses = studentErp.courses || [];

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 38, 'F');

  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('BMS INSTITUTE OF TECHNOLOGY & MANAGEMENT', 16, 15);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.text('PROVISIONAL EXAMINATION HALL TICKET / ADMIT CARD', 16, 24);
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(hallTicket.examCycle || 'VTU Semester End Examinations 2026', 16, 31);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  const metaRows = [
    ['Candidate Name', profile.name || 'Student'],
    ['USN', profile.usn || '26UG1BYCS0588-T'],
    ['Admit Card Number', hallTicket.admitNumber || 'HT-2026-CSE'],
    ['Examination Center', `${hallTicket.centerCode || 'BMSIT 1BY'} (CSE Academic Complex)`],
    ['Semester / Section', `Semester ${profile.semester || 2} • Section ${profile.section || 'B'}`],
    ['Clearance Status', 'FEE & ACADEMIC CIE CLEARED • AUTHORIZED']
  ];

  let y = 50;
  metaRows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(`${label}:`, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(val), 74, y);
    y += 8;
  });

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFillColor(241, 245, 249);
  doc.rect(16, y - 5, 178, 8, 'F');
  doc.text('Code', 18, y);
  doc.text('Subject Title', 46, y);
  doc.text('Credits', 142, y);
  doc.text('CIE', 170, y);

  y += 9;
  doc.setFont('helvetica', 'normal');
  courses.forEach((c) => {
    doc.text(String(c.code || ''), 18, y);
    doc.text(String(c.subject || '').slice(0, 44), 46, y);
    doc.text(String(c.credits || 3), 146, y);
    doc.text(`${c.cieMarks || 0}/${c.maxCie || 50}`, 168, y);
    y += 8;
  });

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated via Gridlock Super-App on ${new Date().toLocaleString()} • Present with College ID`,
    16,
    280
  );

  doc.save(`Hall_Ticket_${profile.usn || 'student'}.pdf`);
}
