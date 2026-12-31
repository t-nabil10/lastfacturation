import qrcode from 'qrcode-generator';
export function qrMatrix(text) {
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  return { size: q.getModuleCount(), dark: (c, r) => q.isDark(r, c) };
}
