// Demovännen – så att Apples granskare (som är ensam) kan prova samspelet. Spelneutral, som vanner.js och rum.js.
// Bara aktiv när wrangler.toml [vars] har DEMO = "1" och en giltig DEMO_KOD (8 tecken ur KOD_TECKEN, alltså utan I, O, 0
// och 1). Förslag: Pixel Pizza "PZZADEMA", Burger Tycoon "BRGRDEMA", Cafe Tycoon "CAFEDEMA". Namnet tas från DEMO_NAMN
// (annars "Demo"). Slå av efter godkännandet genom att sätta DEMO = "0". Kontot finns kvar men syns inte och svarar inte.
//
// Demovännen är ett vanligt konto i lagringen (s:<DEMO_KOD>), men ingen kan logga in på det: h är 'ingen-inloggning',
// som aldrig kan vara en SHA-256 (64 hex), så auth() säger alltid nej. Den
//   – står alltid FÖRST i «öppna ställen» (/van/lage → oppna) med { stalle: DEMO_STALLE ?? 'Demo', steg: 1, dag: 7 },
//     och i vänlistan som inne,
//   – svarar ja direkt: /van/fraga och /van/lagg med demokoden gör en till vän med en gång (bara i ens egen lista,
//     så att demokontot aldrig blir «fullt» av alla granskare och testare),
//   – skickar aldrig någon push och tar aldrig emot någon (pushkoden är alltid null),
//   – kan inte blockeras, döljas eller anmälas: /van/blockera och /van/anmal tar bara bort den ur ens egen vänlista.
// Rummet rör vi inte: /intern/rum för demokoden svarar 'demo' (409). Klienten kör demot lokalt: när man besöker
// demokoden startar day.js en vanlig värddag med en bot-arbetare som jobbar via samma väg som en riktig väns tryck.
//
// Koppla in (en rad, ingen ändring i vanner.js): i index.js importeras Vanner härifrån i stället för från vanner.js:
//   import { Vanner } from './demo.js';   // DEMO (Vanner med demovännen; utan DEMO = "1" beter den sig som förut)
// Testerna: node server/test-demo.mjs
import { VanLogik, KOD_RE, CORS, tvattaKod } from './vanner.js';

const svar = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });

export function demoKod(env) {
  const k = tvattaKod(env?.DEMO_KOD);
  return String(env?.DEMO ?? '') === '1' && KOD_RE.test(k) ? k : null;
}

export class DemoLogik extends VanLogik {
  get demo() { return demoKod(this.env); }
  get demoNamn() { return String(this.env.DEMO_NAMN || 'Demo').slice(0, 16); }
  arDemo(kod) { return !!this.demo && tvattaKod(kod) === this.demo; }

  // kontot finns och står som inne med ett öppet ställe (varje anrop; billigt efter första gången)
  async demoTick() {
    const k = this.demo;
    if (!k) return;
    if (!this.demoKlar) {
      const r = await this.lager.get('s:' + k);
      if (!r) await this.lager.put('s:' + k, { h: 'ingen-inloggning', n: this.demoNamn, sp: 'en', tok: null, v: [], f: [], s: 0, po: {} });
      else if (r.n !== this.demoNamn || r.tok) { r.n = this.demoNamn; r.tok = null; await this.lager.put('s:' + k, r); }
      this.demoKlar = true;
    }
    this.inne.set(k, { t: this.nu(), n: this.demoNamn, oppet: { stalle: String(this.env.DEMO_STALLE || 'Demo').slice(0, 24), steg: 1, dag: 7 } });
  }

  async svara(req) {
    await this.demoTick();
    return super.svara(req);
  }

  // demovännen först i oppna
  async lage(jag, d) {
    const res = await super.lage(jag, d);
    if (!this.demo || res.status !== 200) return res;
    const j = await res.json();
    const i = (j.oppna || []).findIndex((o) => o.kod === this.demo);
    if (i > 0) j.oppna.unshift(...j.oppna.splice(i, 1));
    return svar(j);
  }

  // ja direkt, bara i den egna listan (demokontots lista växer aldrig)
  async demoJa(jag) {
    const k = this.demo;
    if (!jag.r.v.includes(k)) jag.r.v.push(k);
    jag.r.f = jag.r.f.filter((x) => x !== k); jag.r.b = jag.r.b.filter((x) => x !== k);
    await this.lager.put('s:' + jag.kod, jag.r);
    const r = await this.lager.get('s:' + k);
    return this.syns(k, r || { n: this.demoNamn });
  }
  async fraga(jag, d) {
    if (!this.arDemo(d.van)) return super.fraga(jag, d);
    return svar({ ok: true, van: await this.demoJa(jag), vanner: true });
  }
  async lagg(jag, d) {
    if (!this.arDemo(d.van)) return super.lagg(jag, d);
    return svar({ ok: true, van: await this.demoJa(jag) });
  }

  // blockera eller anmäla demovännen: den tas bara bort ur ens egen lista (den blockeras aldrig och syns alltid, så att
  // granskaren alltid har någon att prova med; en anmälan av demokontot sparas inte)
  async demoBort(jag) {
    const k = this.demo;
    jag.r.v = jag.r.v.filter((x) => x !== k); jag.r.f = jag.r.f.filter((x) => x !== k); jag.r.b = jag.r.b.filter((x) => x !== k);
    await this.lager.put('s:' + jag.kod, jag.r);
    return svar({ ok: true });
  }
  async blockera(jag, d) { return this.arDemo(d.van) ? this.demoBort(jag) : super.blockera(jag, d); }
  async anmal(jag, d) { return this.arDemo(d.van) ? this.demoBort(jag) : super.anmal(jag, d); }

  // rummet: demot körs i appen, inte i ett rum
  async rumBehorig(d) {
    if (this.arDemo(d.vard)) return { ok: false, fel: 'demo', status: 409 };
    return super.rumBehorig(d);
  }

  // aldrig push till eller från demokontot
  async pusha(jag, till, typ, giltig) {
    if (this.arDemo(jag.kod)) return 0;
    return super.pusha(jag, till.filter((v) => !this.arDemo(v.kod)), typ, giltig);
  }
}

// Durable Object-klassen med demovännen (samma binding VANNER och samma lagring som vanner.js:s Vanner)
export class Vanner {
  constructor(state, env) { this.logik = new DemoLogik(state.storage, env); }
  fetch(req) { return this.logik.svara(req); }
}
