export const fmtPlain = (n) => Number(n || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const fmtDate = (d) => (d ? String(d).split('-').reverse().join('/') : '');
const U = ['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'];
const D = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
function below100(n) {
  if (n < 20) return U[n];
  if (n < 70) return D[Math.floor(n / 10)] + (n % 10 === 1 ? ' et un' : n % 10 ? '-' + U[n % 10] : '');
  if (n < 80) return n === 71 ? 'soixante et onze' : 'soixante-' + U[n - 60];
  return n === 80 ? 'quatre-vingts' : 'quatre-vingt-' + U[n - 80];
}
function words(n) {
  if (n < 100) return below100(n);
  if (n < 1000) { const c = Math.floor(n / 100), r = n % 100; return (c > 1 ? U[c] + ' ' : '') + 'cent' + (r ? ' ' + below100(r) : c > 1 ? 's' : ''); }
  if (n < 1e6) { const m = Math.floor(n / 1000), r = n % 1000; return (m > 1 ? words(m).replace(/(cent|vingt)s$/, '$1') + ' ' : '') + 'mille' + (r ? ' ' + words(r) : ''); }
  const m = Math.floor(n / 1e6), r = n % 1e6; return words(m) + ' million' + (m > 1 ? 's' : '') + (r ? ' ' + words(r) : '');
}
export function montantEnLettres(x) {
  const c = Math.round(Number(x || 0) * 100), d = Math.floor(c / 100), r = c % 100;
  const s = words(d) + (d >= 1e6 && d % 1e6 === 0 ? ' de' : '') + (d > 1 ? ' dirhams' : ' dirham') + (r ? ' et ' + words(r) + (r > 1 ? ' centimes' : ' centime') : '');
  return s[0].toUpperCase() + s.slice(1);
}
export const solde = (v) => ({ net: v.totalTTC, paye: 0, escompte: 0, creditClient: 0, reste: v.totalTTC });
export const blTotal = (v) => v.totalTTC || 0;
export const blPaid = () => 0;
