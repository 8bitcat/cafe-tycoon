# Beslut (Carl satt inte vid datorn – rekommenderat val, en rad per beslut)

- 2026-12-13 Motorn: kopierad från pizzaspelets senaste commit (d700d92) med `git archive`, inte arbetsmappen – en annan session höll på att ändra pizzeria (köp, ljud) och dess halvfärdiga filer rördes inte.
- 2026-12-13 Köket: Pixelcitys baristajobb (jobb-kafe.js) flyttas in i tycoonmotorn – vyn från baristans sida, gästerna bakom disken. Inget kompisläge (coop) i 1.0.
- 2026-12-13 Namn: den reserverade appen «Cafe Tycoon» (io.eightbitcat.cafetycoon, 6846571385) används. Statistiknamn `cafe-tycoon`, sparnyckel `cafetycoon.*`.
- 2026-12-13 Lokalstegen: Kaffeluckan (solo, 1 bryggrupp, 2 platser) → Hörnkaféet (2 grupper, 3 platser, sirap, anställning). Rosteriet och kedjan visas låsta («kommer i en uppdatering»), som Trattorian i pizzaspelet.
- 2026-12-13 Recept = bas + mjölk + sirap + topping; varje val är en station. Ger en designer där egna drycker faktiskt görs annorlunda i köket.
- 2026-12-13 Personalen: kassören sköter montern (bakverken) – enkel och synlig hjälp, du gör fortfarande kaffet.
- 2026-12-13 Utseendet: nytt formspråk för kaféet (letterboard, kraftpapper, espresso/mint, markis) i stället för pizzaspelets griffeltavla och tomatknappar (grundregel 1).
- 2026-12-13 Köpen: samma upplägg och priser som pizzaspelet (startpaket, gourmetsirap, fler menyplatser, tre kassapåsar) – rekommenderat pris = det spelets egen butik visar.
- 2026-12-13 Köpen, justerat: «Allt» ($3.99: startpaket + gourmetsirap + menyplatser) överst i butiken (SPELMENYER). Gourmetsirapen är bara pepparkakssirap, därför $1.99 i stället för $2.99. Startpaketets «guldkopp» är kosmetisk.
- 2026-12-13 Kompisar (SPELMENYER) ingår inte i 1.0 – pizzaspelet har dem inte heller. Servernotisen (kom tillbaka-push) från egen server cafetycoon.8bitcat.io finns, kopierad från pizzaspelets server (Cloudflare gratisnivå, ingen ny kostnad).
- 2026-12-13 Notisfrågan: kaféets egen ruta efter första dagen med vinst, sedan Apples ruta. «Påminnelser» av/på i inställningarna (av = servern glömmer pushkoden).
- 2026-12-13 Dagens belöning: sju kort (100–300 kr, mysterielåda dag 5, 600 kr + 12 bullar dag 7), svit +10 %/dag upp till +100 %, sparas för sig (cafetycoon.gavor).
- 2026-12-13 Balans efter speltest (skicklig ensam barista, riktiga klick, realtid): Kaffeluckan 21 gäster/dag och ca 580 kr vinst/dag → Hörnkaféet kostar 3 000 kr och 100 nöjda gäster (ca 5 dagar för en van spelare, i stället för 2–3). Hörnkaféet 19–20 gäster/dag ensam → anställ kräver snitt 18 gäster/dag.
- 2026-12-13 Bash `mkdir` i projektmappen hängde sig två gånger; filer skapas i stället med Write/node. Ingen påverkan på spelet.
- 2026-12-13 App-skalet: pizzaspelets pågående (ej committade) hemmabygge med push + köp (ios-linux/, AppDelegate, entitlements, plugins) kopierades och döptes om. Pizzaspelets mapp rördes inte.
