import { pdfName } from './fileName';
import { loadCompany } from './company';
// @ts-ignore
import { renderInvoices, registerLogos, setRenderContext } from '../../pdf/pdf-generator.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const pdfUrl = (doc: any, withStamps: boolean) => {
  const { logo, cachet } = loadCompany();
  registerLogos(logo ? [{ id: 'societe', data: logo }] : []);
  setRenderContext({ withStamps, stamps: cachet ? { societe: { cachet: { data: cachet } } } : {} });
  localStorage.removeItem('fp_modele');
  const url = URL.createObjectURL(new Blob([renderInvoices([{ ...doc, entrepreneurId: 'societe', logoId: logo ? 'societe' : 'none' }], '', 'qr')], { type: 'application/pdf' }));
  return url;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const printDoc = (doc: any, withStamps: boolean, download: boolean) => {
  const url = pdfUrl(doc, withStamps);
  if (download) { const a = document.createElement('a'); a.href = url; a.download = pdfName(doc); a.click(); } else window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
