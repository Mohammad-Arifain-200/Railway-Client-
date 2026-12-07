import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { SEAT_CLASSES } from '../data/railwayData';
import type { ConfirmedBooking } from '../types';

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 220,
    margin: 1,
    color: {
      dark: '#062A18',
      light: '#FFFFFF',
    },
  });
}

function renderBanglaBannerText(color: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 76;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.font = 'bold 42px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('বাংলাদেশ রেলওয়ে', 4, 40);
  return canvas.toDataURL('image/png');
}

function renderRailwayCrestPng(variant: 'white' | 'green'): string {
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const cx = size / 2;
  const cy = size / 2 + 6;
  const gold = variant === 'white' ? '#F8DF8C' : '#D8A21A';
  const emerald = '#0B5A34';

  // Top Shapla badge
  ctx.beginPath();
  ctx.arc(cx, 20, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = gold;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, 10);
  ctx.lineTo(cx - 5, 23);
  ctx.lineTo(cx + 5, 23);
  ctx.closePath();
  ctx.fillStyle = emerald;
  ctx.fill();

  // Outer gold ring + green circle
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fillStyle = emerald;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = gold;
  ctx.stroke();

  // Inner white ring
  ctx.beginPath();
  ctx.arc(cx, cy, 38, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = gold;
  ctx.stroke();

  // Red ornamental medallion
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#D42F27';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  // Gold center disk
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fillStyle = '#F2C849';
  ctx.fill();

  // Locomotive silhouette inside center disk
  ctx.fillStyle = '#175C8B';
  ctx.fillRect(cx - 9, cy - 10, 18, 15);
  ctx.fillStyle = '#D9EEF7';
  ctx.fillRect(cx - 6, cy - 7, 5, 4);
  ctx.fillRect(cx + 1, cy - 7, 5, 4);
  ctx.fillStyle = '#F5D042';
  ctx.fillRect(cx - 9, cy, 18, 4);
  ctx.fillStyle = '#D42F27';
  ctx.fillRect(cx - 9, cy + 4, 18, 5);

  return canvas.toDataURL('image/png');
}

function formatReadableDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getSeatAndCoach(seatStr: string, defaultCoach: string): { coach: string; seat: string } {
  const trimmed = seatStr.trim();
  if (trimmed.includes('-')) {
    const [coachPart, ...rest] = trimmed.split('-');
    return { coach: coachPart || defaultCoach, seat: rest.join('-') || trimmed };
  }
  return { coach: defaultCoach, seat: trimmed };
}

function drawVectorBarcode(doc: jsPDF, seed: string, x: number, y: number, w: number, h: number) {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const units: { offset: number; width: number }[] = [];
  let cursor = 0;
  units.push({ offset: cursor, width: 1.5 });
  cursor += 2.6;
  units.push({ offset: cursor, width: 1.5 });
  cursor += 3.2;

  for (let i = 0; i < 32; i++) {
    hash ^= i * 37 + 13;
    hash = Math.imul(hash, 16777619);
    const bw = ((hash >>> 0) % 3) + 1;
    const gap = ((hash >>> 4) % 2) + 1.2;
    units.push({ offset: cursor, width: bw * 0.85 });
    cursor += bw * 0.85 + gap;
  }

  units.push({ offset: cursor, width: 1.5 });
  cursor += 2.6;
  units.push({ offset: cursor, width: 1.5 });
  cursor += 2;

  const scale = w / cursor;
  doc.setFillColor(17, 24, 39);
  for (const bar of units) {
    doc.rect(x + bar.offset * scale, y, bar.width * scale, h, 'F');
  }
}

export async function downloadTicketPdf(booking: ConfirmedBooking): Promise<void> {
  const qrDataUrl = await generateQrDataUrl(booking.qrPayload);
  const banglaWhitePng = renderBanglaBannerText('#FFFFFF');
  const banglaGreenPng = renderBanglaBannerText('#0B5A34');
  const crestWhitePng = renderRailwayCrestPng('white');
  const crestGreenPng = renderRailwayCrestPng('green');

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const passengers =
    booking.passengers && booking.passengers.length > 0
      ? booking.passengers
      : [
          {
            seat: `${booking.coach}-1`,
            name: booking.passengerName,
            phone: booking.passengerPhone,
          },
        ];

  const totalTickets = passengers.length;
  const totalPages = Math.ceil(totalTickets / 2);
  const perTicketFare = Math.round(booking.totalFare / Math.max(1, totalTickets));
  const clsFound = SEAT_CLASSES.find((c) => c.code === booking.seatClass);
  const classNameDisplay = clsFound ? clsFound.label : booking.seatClass;
  const formattedDate = formatReadableDate(booking.date);
  const fromStation = booking.fromStation || booking.train.from;
  const toStation = booking.toStation || booking.train.to;
  const departureTimeDisplay = booking.departureTime || booking.train.departureTime;

  const drawPageHeaderFooter = (pageNum: number) => {
    doc.setFillColor(247, 245, 238);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setTextColor(11, 90, 52);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(
      `BANGLADESH RAILWAY · OFFICIAL E-TICKET BOARDING PASSES (${totalTickets} TICKET${
        totalTickets > 1 ? 'S' : ''
      })`,
      11,
      11
    );
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(74, 93, 82);
    doc.setFontSize(8.5);
    doc.text(
      `PNR: ${booking.pnr}   |   TXN: ${booking.transactionId}   |   Payment: ${booking.paymentMethod.toUpperCase()}`,
      11,
      16
    );
    doc.text(`Page ${pageNum} of ${totalPages}`, 182, 11);

    // Bottom guidelines
    doc.setTextColor(74, 93, 82);
    doc.setFontSize(8);
    doc.text(
      'Travel Advisory: Carry original NID/Passport alongside this QR E-Ticket. Arrive 30 mins prior to departure. 24/7 Helpline: 131',
      11,
      284
    );
  };

  passengers.forEach((passenger, idx) => {
    const slotOnPage = idx % 2;
    const pageNum = Math.floor(idx / 2) + 1;

    if (idx > 0 && slotOnPage === 0) {
      doc.addPage();
    }
    if (slotOnPage === 0) {
      drawPageHeaderFooter(pageNum);
    }

    const ticketNo = totalTickets > 1 ? `${booking.pnr}-${idx + 1}` : booking.pnr;
    const { coach, seat } = getSeatAndCoach(passenger.seat, booking.coach);

    const cardX = 11;
    const cardY = slotOnPage === 0 ? 24 : 148;
    const cardW = 188;
    const cardH = 104;
    const splitX = cardX + 135; // 72% left main ticket, 28% right stub

    // Outer white rounded boarding pass card
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(11, 90, 52);
    doc.setLineWidth(0.45);
    doc.roundedRect(cardX, cardY, cardW, cardH, 3.5, 3.5, 'FD');

    // ---------------- LEFT MAIN TICKET ----------------
    // Top Emerald Header Bar (left zone)
    doc.setFillColor(11, 90, 52);
    doc.roundedRect(cardX, cardY, splitX - cardX, 21, 3.5, 3.5, 'F');
    // Square off bottom-right & bottom-left of banner
    doc.rect(cardX, cardY + 12, splitX - cardX, 9, 'F');

    // Double pale-emerald stripe under top banner
    doc.setFillColor(227, 238, 231);
    doc.rect(cardX + 0.3, cardY + 21, splitX - cardX - 0.5, 1.2, 'F');
    doc.setFillColor(11, 90, 52);
    doc.rect(cardX + 0.3, cardY + 22.2, splitX - cardX - 0.5, 0.8, 'F');

    // Crest + vertical separator + Bangla/English title
    if (crestWhitePng) {
      doc.addImage(crestWhitePng, 'PNG', cardX + 4, cardY + 2.5, 16, 16);
    }
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.4);
    doc.line(cardX + 22.5, cardY + 4, cardX + 22.5, cardY + 17.5);

    if (banglaWhitePng) {
      doc.addImage(banglaWhitePng, 'PNG', cardX + 25, cardY + 3.2, 46, 7.5);
    }
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('BANGLADESH RAILWAY', cardX + 25.5, cardY + 16);

    // Outlined TRAIN TICKET capsule on top banner
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.5);
    doc.roundedRect(cardX + 94, cardY + 5.5, 36, 9.5, 4.5, 4.5, 'D');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('TRAIN TICKET', cardX + 112, cardY + 11.7, { align: 'center' });

    // Subtle National Memorial Watermark lines in center body
    doc.setDrawColor(232, 240, 235);
    doc.setLineWidth(0.35);
    const wmX = cardX + 66;
    const wmBaseY = cardY + 78;
    doc.triangle(wmX, wmBaseY - 40, wmX - 11, wmBaseY, wmX + 11, wmBaseY, 'D');
    doc.triangle(wmX, wmBaseY - 32, wmX - 19, wmBaseY, wmX + 19, wmBaseY, 'D');
    doc.triangle(wmX, wmBaseY - 22, wmX - 27, wmBaseY, wmX + 27, wmBaseY, 'D');

    // Row 1: Passenger Name + Ticket No (beside QR code)
    doc.setTextColor(11, 90, 52);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('Passenger Name', cardX + 6, cardY + 29.5);
    doc.text('Ticket No.', cardX + 54, cardY + 29.5);

    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(passenger.name.slice(0, 22), cardX + 6, cardY + 35);
    doc.text(ticketNo, cardX + 54, cardY + 35);

    // Thin divider below Row 1 (up to QR box)
    doc.setDrawColor(11, 90, 52);
    doc.setLineWidth(0.25);
    doc.line(cardX + 6, cardY + 38.5, cardX + 99, cardY + 38.5);

    // Row 2: From -> To
    doc.setTextColor(11, 90, 52);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('From', cardX + 6, cardY + 44);
    doc.text('To', cardX + 54, cardY + 44);

    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(fromStation, cardX + 6, cardY + 50);
    doc.setTextColor(11, 90, 52);
    doc.setFontSize(11);
    doc.text('->', cardX + 43, cardY + 50);
    doc.setTextColor(17, 24, 39);
    doc.setFontSize(10.5);
    doc.text(toStation, cardX + 54, cardY + 50);

    // QR Code on right of Rows 1 & 2
    doc.addImage(qrDataUrl, 'PNG', cardX + 103, cardY + 26, 26.5, 26.5);

    // Divider spanning main ticket
    doc.setDrawColor(11, 90, 52);
    doc.setLineWidth(0.28);
    doc.line(cardX + 6, cardY + 56, splitX - 5, cardY + 56);

    // Row 3: Train Name | Train No. | Class | Seat / Coach
    doc.setTextColor(11, 90, 52);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('Train Name', cardX + 6, cardY + 62);
    doc.text('Train No.', cardX + 52, cardY + 62);
    doc.text('Class', cardX + 74, cardY + 62);
    doc.text('Seat / Coach', cardX + 104, cardY + 62);

    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(booking.train.name.slice(0, 22), cardX + 6, cardY + 68);
    doc.text(booking.train.number, cardX + 52, cardY + 68);
    doc.text(classNameDisplay.slice(0, 14), cardX + 74, cardY + 68);
    doc.text(`${coach} / ${seat}`, cardX + 104, cardY + 68);

    // Vertical separators for Row 3
    doc.setDrawColor(11, 90, 52);
    doc.setLineWidth(0.25);
    doc.line(cardX + 49, cardY + 58.5, cardX + 49, cardY + 71);
    doc.line(cardX + 71, cardY + 58.5, cardX + 71, cardY + 71);
    doc.line(cardX + 101, cardY + 58.5, cardX + 101, cardY + 71);

    // Divider below Row 3
    doc.line(cardX + 6, cardY + 74, splitX - 5, cardY + 74);

    // Row 4: Date | Departure Time | Fare
    doc.setTextColor(11, 90, 52);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('Date', cardX + 6, cardY + 80.5);
    doc.text('Departure Time', cardX + 49, cardY + 80.5);
    doc.text('Fare (BDT)', cardX + 96, cardY + 80.5);

    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(formattedDate, cardX + 6, cardY + 87);
    doc.text(departureTimeDisplay, cardX + 49, cardY + 87);
    doc.text(`BDT ${perTicketFare.toFixed(2)}`, cardX + 96, cardY + 87);

    // Vertical separators for Row 4
    doc.line(cardX + 45, cardY + 77, cardX + 45, cardY + 90);
    doc.line(cardX + 92, cardY + 77, cardX + 92, cardY + 90);

    // ---------------- RIGHT TEAR-OFF STUB ----------------
    const stubX = splitX + 4.5;
    if (crestGreenPng) {
      doc.addImage(crestGreenPng, 'PNG', stubX, cardY + 5.5, 11, 11);
    }
    doc.setDrawColor(11, 90, 52);
    doc.setLineWidth(0.3);
    doc.line(stubX + 13, cardY + 6, stubX + 13, cardY + 16);

    if (banglaGreenPng) {
      doc.addImage(banglaGreenPng, 'PNG', stubX + 14.5, cardY + 5.5, 31, 5.2);
    }
    doc.setTextColor(11, 90, 52);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.text('BANGLADESH RAILWAY', stubX + 14.8, cardY + 14.5);

    // Solid green TRAIN TICKET capsule on stub
    doc.setFillColor(11, 90, 52);
    doc.roundedRect(stubX, cardY + 20, 44, 7.5, 3.6, 3.6, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('TRAIN TICKET', stubX + 22, cardY + 25.1, { align: 'center' });

    // Stub summary fields
    doc.setTextColor(11, 90, 52);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.text('Passenger Name', stubX, cardY + 33.5);
    doc.setTextColor(17, 24, 39);
    doc.setFontSize(8.5);
    doc.text(passenger.name.slice(0, 20), stubX, cardY + 38);

    doc.setTextColor(11, 90, 52);
    doc.setFontSize(6.8);
    doc.text('Ticket No.', stubX, cardY + 45.5);
    doc.setTextColor(17, 24, 39);
    doc.setFontSize(8.5);
    doc.text(ticketNo, stubX, cardY + 50);

    doc.setTextColor(11, 90, 52);
    doc.setFontSize(6.8);
    doc.text('From', stubX, cardY + 57.5);
    doc.setTextColor(17, 24, 39);
    doc.setFontSize(8.5);
    doc.text(fromStation, stubX, cardY + 62);

    doc.setTextColor(11, 90, 52);
    doc.setFontSize(6.8);
    doc.text('To', stubX, cardY + 69.5);
    doc.setTextColor(17, 24, 39);
    doc.setFontSize(8.5);
    doc.text(toStation, stubX, cardY + 74);

    // Vector 1D Barcode + Ticket No
    drawVectorBarcode(doc, ticketNo, stubX, cardY + 79, 44, 10.5);
    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(ticketNo, stubX + 22, cardY + 93.2, { align: 'center' });

    // Bottom Emerald Double-Accent Footer across full ticket
    doc.setFillColor(11, 90, 52);
    doc.rect(cardX + 0.3, cardY + cardH - 6.2, cardW - 0.6, 0.7, 'F');
    doc.setFillColor(227, 238, 231);
    doc.rect(cardX + 0.3, cardY + cardH - 5.5, cardW - 0.6, 1.1, 'F');
    doc.setFillColor(11, 90, 52);
    doc.roundedRect(cardX, cardY + cardH - 4.4, cardW, 4.4, 2, 2, 'F');
    doc.rect(cardX, cardY + cardH - 4.4, cardW, 2.2, 'F');

    // Vertical Dashed Perforation Line + Cutout Notches
    doc.setDrawColor(11, 90, 52);
    doc.setLineWidth(0.4);
    for (let dy = cardY + 3.5; dy < cardY + cardH - 3.5; dy += 3.2) {
      doc.line(splitX, dy, splitX, Math.min(dy + 1.8, cardY + cardH - 3));
    }

    // Semicircular cutout circles matching page background
    doc.setFillColor(247, 245, 238);
    doc.setDrawColor(11, 90, 52);
    doc.setLineWidth(0.35);
    doc.circle(splitX, cardY, 2.8, 'FD');
    doc.circle(splitX, cardY + cardH, 2.8, 'FD');
    doc.circle(cardX, cardY + 46, 2.5, 'FD');
    doc.circle(cardX + cardW, cardY + 46, 2.5, 'FD');
  });

  doc.save(`${booking.pnr}-Bangladesh-Railway-Tickets.pdf`);
}
