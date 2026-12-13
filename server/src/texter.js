// Vänmodulens pushtexter (vanner.js), på mottagarens språk (det appen senast skickade i /van/ny eller /van/lage).
// Inget spelnamn här: {spel} och rubriken kommer från env.SPELNAMN (wrangler.toml [vars]), så att Café Tycoon kan
// kopiera filen rakt av. {namn} = avsändarens namn (rentNamn).
//   online  en vän öppnade spelet efter minst 20 minuter borta
//   fraga   någon tryckte på en i spelet och vill bli vän
export const TEXTER = {
  sv: { online: '{namn} är online i {spel}', fraga: '{namn} vill bli din vän i {spel}' },
  en: { online: '{namn} is online in {spel}', fraga: '{namn} wants to be your friend in {spel}' },
};
export const SPRAKEN = Object.keys(TEXTER);

export function text(sprak, slag, varden) {
  const s = TEXTER[sprak] ? sprak : 'en';
  return TEXTER[s][slag].replace(/\{(\w+)\}/g, (m, k) => (k in varden ? String(varden[k]) : m));
}
