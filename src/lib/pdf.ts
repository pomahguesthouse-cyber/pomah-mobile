import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const formatIDR = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })
    .format(Math.round(n)).replace('IDR', 'Rp');

const formatDate = (dateString: string) => {
  if (!dateString) return '';
  return new Date(dateString).toLocaleDateString('id-ID', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
};

export const generateInvoiceBlob = async (booking: any, property: any): Promise<Blob> => {
  const doc = new jsPDF();
  
  // Header
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text(property?.name || 'Pomah Guesthouse', 14, 20);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(property?.address || '', 14, 27);
  doc.text(`Phone/WA: ${property?.phone || property?.whatsapp_number || ''}`, 14, 32);

  const isPaid = booking?.payment_status === 'paid';

  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text(isPaid ? 'TANDA TERIMA' : 'INVOICE', 196, 20, { align: 'right' });
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`No: ${booking?.reference_code || booking?.id?.slice(0, 8) || '-'}`, 196, 27, { align: 'right' });
  doc.text(`Tanggal: ${new Date().toLocaleDateString('id-ID')}`, 196, 32, { align: 'right' });

  // Bill To
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Ditagihkan Kepada:', 14, 45);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Nama: ${booking?.guests?.full_name || '-'}`, 14, 52);
  doc.text(`No. HP: ${booking?.guests?.phone || '-'}`, 14, 57);

  // Booking Details
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Detail Reservasi:', 100, 45);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Check-in: ${formatDate(booking?.check_in)}`, 100, 52);
  doc.text(`Check-out: ${formatDate(booking?.check_out)}`, 100, 57);
  doc.text(`Malam: ${booking?.nights || 1} Malam`, 100, 62);

  // Table
  const roomName = booking?.rooms?.number ? `Kamar ${booking.rooms.number}` : 'Kamar';
  const typeName = booking?.room_types?.name || '';
  const itemDesc = `${roomName} ${typeName ? `(${typeName})` : ''}`;
  
  autoTable(doc, {
    startY: 75,
    head: [['Deskripsi', 'Harga/Malam', 'Malam', 'Total']],
    body: [
      [itemDesc, formatIDR(booking?.nightly_rate || 0), booking?.nights || 1, formatIDR(booking?.total_amount || 0)]
    ],
    theme: 'grid',
    headStyles: { fillColor: [16, 185, 129] }, // Emerald 500
  });

  const finalY = (doc as any).lastAutoTable.finalY || 95;

  // Summary
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Total Keseluruhan:', 130, finalY + 10);
  doc.text(formatIDR(booking?.total_amount || 0), 196, finalY + 10, { align: 'right' });
  
  doc.text('Sudah Dibayar:', 130, finalY + 17);
  doc.text(formatIDR(booking?.paid_amount || 0), 196, finalY + 17, { align: 'right' });
  
  const sisa = Math.max(0, (booking?.total_amount || 0) - (booking?.paid_amount || 0));
  doc.text('Sisa Tagihan:', 130, finalY + 24);
  doc.text(formatIDR(sisa), 196, finalY + 24, { align: 'right' });

  // Payment Status
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  if (isPaid) {
    doc.setTextColor(16, 185, 129); // Emerald
    doc.text('LUNAS', 196, finalY + 35, { align: 'right' });
  } else {
    doc.setTextColor(239, 68, 68); // Red
    doc.text('BELUM LUNAS', 196, finalY + 35, { align: 'right' });
  }

  doc.setTextColor(0, 0, 0);

  // Bank details if available
  if (property?.payment_bank_name && property?.payment_account_number) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Instruksi Pembayaran:', 14, finalY + 15);
    doc.setFont('helvetica', 'normal');
    doc.text(`Bank: ${property.payment_bank_name}`, 14, finalY + 20);
    doc.text(`No. Rekening: ${property.payment_account_number}`, 14, finalY + 25);
    doc.text(`Atas Nama: ${property.payment_account_holder || '-'}`, 14, finalY + 30);
  }

  return doc.output('blob');
};
