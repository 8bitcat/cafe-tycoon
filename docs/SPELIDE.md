# Café Tycoon – utredning och spelidé (2026-12-13)

Carl 2026-12-13 (Kontrolltornet): «Utred hur vi kan bygga vidare på café tycoon kolla på Pixelcity. Hur deras café är
och bygg ett spel som följer tycoons reglerna. Följer alla våra regler för iOS appar.»

Appen finns redan reserverad i App Store Connect: **«Cafe Tycoon»**, bundle `io.eightbitcat.cafetycoon`,
Apple ID **6846571385** (projektminnet `project_tycoon-namn.md`).

---

## 1. Vad vi bygger vidare på

### Pixelcitys kafé (`snabbfilen/js/jobs/jobb-kafe.js`, 1 868 rader)
Baristajobbet bakom disken, sett från baristans sida. Det är spelets hjärta, och det finns redan:
- **Gästerna** står på andra sidan disken (tre platser), säger sin beställning högt och visar den i en pratbubbla med
  tålamodsmätare. Väntar de för länge går de.
- **Drycken görs i steg, som på riktigt:** MALA i kvarnen → BRYGGA i en av espressomaskinens två grupper → ÅNGA
  mjölken → LATTEKONST på bänken. Varm choklad = KAKAO i en mugg → ÅNGA. Felgjord kopp hälls ut i DISKEN.
- **Bakverken** (kanelbulle, kladdkaka, prinsesstårta) tas ur glasmontern, som en bagare fyller på.
- **Allt är ritat i Pixelcitys pixelstil** (384×216, ett pixelkorn, ljus från vänster, dither): tegel, fönster,
  pendellampor, griffeltavlor med menyn, mässingsskyltar, krom på maskinen, manometrar med nålar, ånga som väller.
- Saknas för ett tycoonspel: ekonomi (inköp, priser, hyra), en egen meny, dagar, progression och personal.

### Tycoonmotorn i Pizzeria Tycoon: Pixel Pizza (`D:\GamesProjects\pizzeria`)
Samma motor som Carl redan valt för tycoonspelen (`pizzeria/docs/SPELIDE.md`): dagar på ~3 minuter, kvällsmeny med
grossist, meny och lokal, en designer för egna recept med smakprofil och betyg per kundgrupp, anställ-lapp med två
mätare, lokalsteg, statistik, betygsfråga, «Fler spel», självuppdatering (Capgo) och bygget hemma (xtool i WSL).

### Tycoonreglerna (Carl 2026-12-13, ur pizzaspelet)
1. **Man börjar alltid själv.** Första lokalen är solo: där går det inte att anställa alls.
2. **Anställning först i nästa lokal**, och bara när båda mätarna är fulla: kassan ≥ 2 veckolöner och i snitt
   ≥ N gäster per dag de senaste 3 dagarna. N sätts efter speltest så att en skicklig spelare når det ensam.
3. **Synlig progression från skräp till kedja:** ny skylt, ny maskin, fler platser och en ny titel för varje steg.
   Nästa mål syns alltid överst på skärmen.
4. **Egna recept** som gästerna beställer från din meny. Gästgrupperna tycker olika.
5. **Köpen hjälper progressionen** men låser den aldrig, och säljer aldrig bort solo-regeln.
6. **Pixelcitys pixelstil, 384×216**, app direkt (inte webb först).

---

## 2. Spelet i en mening
Du hyr en trång kaffelucka och gör varje kopp själv. När kassan och gästerna räcker flyttar du till ett riktigt
kafé och anställer en kassör, och till slut har du ett rosteri och en kedja.

**Varje dag (3 min):** gör drycker och servera (Pixelcity-delen) → dagens kassa → kvällen: köp bönor och mjölk,
ändra menyn, designa drycker, anställ, bygg om → nästa dag.

## 3. Progressionen

| Steg | Lokal | Maskinen | Låses upp av |
|---|---|---|---|
| 1 | **Kaffeluckan**: en lucka i ett trapphus, flagnande färg, en naken glödlampa, två platser vid disken, montern med bara bullar | En gammal maskin med **en** bryggrupp | Start. **Solo** – ingen anställning |
| 2 | **Hörnkaféet**: tegel, fönster, pendellampor, växter, tre platser vid disken, hela montern | Två bryggrupper, sirapshyllan låses upp | Kassa 3 000 kr + 100 nöjda gäster |
| 3 | **Första anställda** (i Hörnkaféet): kassören tar bakverken ur montern och serverar dem | | Båda mätarna |
| 4 | **Rosteriet** (eget rosteri, uteservering) | | Kommer i en uppdatering |
| 5 | **Kedjan** | | Kommer i en uppdatering |

## 4. Dryckerna och dryckesdesignern
Varje dryck är ett recept med fyra val, och varje val är en station i kaféet:

| Val | Alternativ | Station |
|---|---|---|
| Bas | Espresso, kakao, te | Kvarn → bryggrupp / kakaoburken / tekranen |
| Mjölk | Ingen, ångad mjölk | Ångröret |
| Sirap | Ingen, vanilj, karamell, hasselnöt (från Hörnkaféet) | Sirapshyllan |
| Topping | Ingen, lattekonst (bara espresso + mjölk), grädde, kanel | Bakbänken |

Klassikerna finns från start: Espresso, Cappuccino, Latte, Varm choklad, Te. Egna drycker döps och prissätts i
designern. Smakprofilen har fem axlar – sött, beskt, krämigt, kryddigt, mysigt – och fyra gästgrupper:
**studenter, kontorsfolk, familjer, pensionärer**. En provpanel på tre gäster säger vad de tycker.

Prisförslaget i designern (`fairPrice` i taste.js) utgår från den grupp som gillar drycken mest: högst 15 % över
dess budget, avrundat nedåt till hela femmor, och aldrig under kostnaden + 8 kr. Espresso 25:-, cappuccino 35:-,
de fina dryckerna 40:-.

Bakverken köps från bageriet i kvällsmenyn och säljs till ett fast pris.

## 5. Personalen
Kassören (från Hörnkaféet): tar bakverken ur montern och ger dem till gästerna och gör gästerna lite mer
tålmodiga (vänlighet). Du gör kaffet. Fler roller kommer med Rosteriet.
Kassören anställs när kassan räcker till två veckors lön och snittet de senaste tre dagarna är minst 18 gäster
(`HIRE_RULE`, speltest 13 dec).

## 6. Köp i appen (med 1.0)
| Köp | Typ | Pris |
|---|---|---|
| Startpaketet: 1 500 kr i kassan + guldkannan | Engång | $1.99 |
| Gourmetsirap: pepparkaka, lavendel, lönn | Engång | $2.99 |
| Fler menyplatser (+2 i varje lokal) | Engång | $1.99 |
| Liten kassapåse 1 000 kr / Kassapåse 2 500 kr / Kassaskåpet 8 000 kr | Förbrukning | $1.99 / $3.99 / $9.99 |

## 7. Grundreglerna för iOS-appar
Egna menyer i kaféets formspråk (letterboard i svart filt med vita bokstäver, kraftpapperslappar, espressobruna och
mintgröna knappar, randig markis), få tryck, dagens belöning med sju kort och förlåtande streak, lokala notiser,
betygsfrågan i glada ögonblick, «Fler spel», statistik till stats.8bitcat.io, köp i 1.0. Ljud från den lokala AI:n
(genereras i grafikkortskön och läggs in via OTA, som Computer Store Tycoon). Servernotiser saknas i 1.0 – se BESLUT.md.
