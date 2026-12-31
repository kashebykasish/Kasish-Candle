const PDFDocument = require('pdfkit');

const money = (n) => `Rs. ${Number(n || 0).toFixed(2)}`; // built-in PDF fonts lack the ₹ glyph

function streamInvoice(order, settings, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  doc.pipe(res);
  const brown = '#493323';
  const gold = '#C6A46A';
  const biz = settings.invoice || {};

  doc.font('Times-Roman').fontSize(26).fillColor(brown).text('KASHÉ', { characterSpacing: 6 });
  doc.font('Helvetica').fontSize(8).fillColor(gold).text('THE ART OF SCENT', { characterSpacing: 3 });
  doc.moveDown(0.5).fontSize(9).fillColor('#30251F');
  if (biz.businessName) doc.text(biz.businessName);
  if (biz.address) doc.text(biz.address);
  if (biz.gstin) doc.text(`GSTIN: ${biz.gstin}`);

  doc.fontSize(16).fillColor(brown).text('INVOICE', 400, 50, { align: 'right' });
  doc.fontSize(9).fillColor('#30251F')
    .text(`Invoice no: ${order.orderNumber}`, 350, 75, { align: 'right' })
    .text(`Date: ${new Date(order.createdAt).toLocaleDateString('en-IN')}`, { align: 'right' })
    .text(`Payment: ${order.payment.method.toUpperCase()} (${order.payment.status})`, { align: 'right' });

  const a = order.shippingAddress;
  doc.moveDown(3).x = 50;
  doc.fontSize(9).fillColor(gold).text('BILL / SHIP TO', 50);
  doc.fillColor('#30251F').text(a.fullName).text(`${a.line1}${a.line2 ? ', ' + a.line2 : ''}`).text(`${a.city}, ${a.state} ${a.pincode}`).text(`${a.phone} · ${a.email}`);

  let y = doc.y + 24;
  doc.rect(50, y, 495, 20).fill(brown);
  doc.fillColor('#F4EBDD').fontSize(9);
  doc.text('ITEM', 58, y + 6).text('QTY', 340, y + 6).text('PRICE', 395, y + 6).text('AMOUNT', 470, y + 6);
  y += 28;
  doc.fillColor('#30251F');
  for (const i of order.items) {
    doc.text(`${i.name}${i.variantName ? ' – ' + i.variantName : ''}`, 58, y, { width: 270 });
    doc.text(String(i.quantity), 340, y).text(money(i.price), 395, y).text(money(i.price * i.quantity), 470, y);
    y = Math.max(doc.y, y + 14) + 6;
    if (y > 740) { doc.addPage(); y = 50; }
  }
  doc.moveTo(50, y).lineTo(545, y).strokeColor(gold).stroke();
  y += 10;
  const p = order.pricing;
  const row = (l, v, bold) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').text(l, 340, y).text(v, 470, y);
    y += 16;
  };
  row('Subtotal', money(p.subtotal));
  if (p.discount) row('Discount', `- ${money(p.discount)}`);
  row('Shipping', p.shipping ? money(p.shipping) : 'Free');
  if (p.codFee) row('COD fee', money(p.codFee));
  if (p.tax) row('GST (included)', money(p.tax));
  row('TOTAL', money(p.total), true);

  doc.font('Helvetica').fontSize(8).fillColor('#7a6a5e').text(biz.footerNote || 'Thank you for choosing KASHÉ.', 50, 780, { align: 'center', width: 495 });
  doc.end();
}

module.exports = { streamInvoice };
