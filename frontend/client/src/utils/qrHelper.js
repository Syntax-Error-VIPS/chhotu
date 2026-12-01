import QRCode from 'qrcode';

/**
 * Generate a standard ISO-18004 scannable QR code data URL completely offline.
 */
export async function generateQrDataUrl(payloadText, width = 160) {
  if (!payloadText) return '';
  return QRCode.toDataURL(String(payloadText), {
    width,
    margin: 1,
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
}
