import type { Register } from 'claude-code'

// Modell-Weiche
// 1. Anzeige: Die Statuszeile zeigt immer, welches Modell gerade arbeitet –
//    der Chat selbst oder ein Agent (z. B. „Arbeitet: Opus 5.5 (Agent)“).
//    Läuft ein Agent (auch im Hintergrund, während der Chat wartet), bleibt er
//    so lange sichtbar, bis er fertig ist.
// 2. Weiche: Kleine Fragen im Chat gehen an Haiku, richtige Arbeit ans
//    Sitzungsmodell. Agenten fasst die Weiche nie an.

type Modus = 'auto' | 'klein' | 'gross'
type Wahl = 'klein' | 'gross'

const KLEIN = 'haiku'

const ARBEIT =
  /\b(bau|baue|bauen|erstell|programmier|implementier|schreib|änder|aender|umbau|refactor|fix|behebe?|debug|repariere?|install|einricht|richte|lade hoch|hochlad|upload|migrier|analysier|untersuch|prüf|pruef|teste?|review|lösch|loesch|datei|ordner|script|skript|code|funktion|fehler|error|server|resource|mod|plugin|build|create|implement|write|change|update|delete|analy[sz]e)\w*/i

const KLEINKRAM =
  /^(hi|hallo|hey|danke|super|cool|moin|servus|thx|thanks)\b|^(was|wer|wie|wann|wo|warum|wieso|welche[rsn]?|ist|sind|kann|gibt|what|who|how|when|where|why|is|are|can)\b/i

// Kurze Zustimmungen: bleiben beim Modell der vorigen Antwort.
const ZUSTIMMUNG =
  /^(ja|jo|jup|yes|ok|okay|passt|gut|genau|klar|mach( das| es| weiter)?|weiter|los|leg los|go|einverstanden|freigegeben|1|2|3)\b[\s.!,]*\S{0,40}$/i

let modus: Modus = 'auto'
let letzteWahl: Wahl = 'gross'
const wahlProTurn = new Map<string, Wahl>()

// Chat: Modell, solange eine Chat-Antwort läuft. Agenten: Agent-Id → Modell,
// vom ersten Schritt bis der Agent fertig ist (auch im Hintergrund).
let chatAktiv: string | undefined
const agenten = new Map<string, string>()
let zuletzt = ''

function nachRegeln(text: string): Wahl | undefined {
  const t = text.trim()
  if (t.length > 400 || t.includes('```') || /[A-Za-z]:\|\/\w+\.\w+/.test(t)) return 'gross'
  if (ARBEIT.test(t)) return 'gross'
  if (t.length <= 80 && (KLEINKRAM.test(t) || !/\s/.test(t))) return 'klein'
  return undefined
}

export function anzeigeName(id: string): string {
  const m = id.match(/(haiku|sonnet|opus|fable)(?:-(\d+)(?:-(\d+))?)?/i)
  const fam = m?.[1]
  if (!m || !fam) return id
  const name = fam.charAt(0).toUpperCase() + fam.slice(1).toLowerCase()
  if (!m[2]) return name
  return m[3] && m[3].length <= 2 ? `${name} ${m[2]}.${m[3]}` : `${name} ${m[2]}`
}

function zeigen($: { ui: { status: (t?: string) => unknown } }) {
  const zusatz = modus === 'auto' ? '' : ` · Weiche fest: ${modus}`
  if (!chatAktiv && agenten.size === 0) {
    $.ui.status(zuletzt ? `Zuletzt: ${zuletzt}${zusatz}` : undefined)
    return
  }
  const teile: string[] = []
  if (chatAktiv) teile.push(`${chatAktiv} (Chat)`)
  const zaehl = new Map<string, number>()
  for (const a of agenten.values()) zaehl.set(a, (zaehl.get(a) ?? 0) + 1)
  for (const [name, n] of zaehl) teile.push(n > 1 ? `${n}× ${name} (Agenten)` : `${name} (Agent)`)
  const vorne = chatAktiv ? 'Arbeitet' : 'Chat wartet · Im Hintergrund arbeitet'
  $.ui.status(`${vorne}: ${teile.join(' + ')}${zusatz}`)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'weiche',
      description: 'Modell-Weiche: /weiche auto | klein | gross',
    })
    return next(e)
  })

  on('command.run', { command: 'weiche' }, async ($, e) => {
    const a = e.args.trim().toLowerCase().replace('groß', 'gross')
    if (a === 'auto' || a === 'klein' || a === 'gross') {
      modus = a
      zeigen($)
      const wort = {
        auto: 'automatisch',
        klein: 'immer das kleine Modell im Chat',
        gross: 'immer das große Modell im Chat',
      }[a]
      return { text: `Modell-Weiche steht jetzt auf: ${wort}.` }
    }
    return { text: `Modell-Weiche steht auf „${modus}“. Möglich: /weiche auto, /weiche klein, /weiche gross` }
  })

  // Entscheidung am Anfang jeder Chat-Antwort. Agenten: nie.
  on('turn.start', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)

    // Aufräumen: Agenten, die abgebrochen wurden, nicht ewig anzeigen.
    if (agenten.size > 0) {
      const liste = await $.agent.list().catch(() => undefined)
      if (liste) {
        const laeuft = new Set(liste.filter(x => ['pending', 'running', 'waiting'].includes(x.status)).map(x => x.id))
        for (const id of [...agenten.keys()]) if (!laeuft.has(id)) agenten.delete(id)
      }
    }

    let wahl: Wahl = 'gross'
    if (modus === 'klein') wahl = 'klein'
    else if (modus === 'auto') {
      const t = e.text.trim()
      if (t === '' || ZUSTIMMUNG.test(t)) wahl = letzteWahl
      else
        wahl =
          nachRegeln(t) ??
          ((await $.model
            .classify(
              `Ist diese Nachricht an einen Programmier-Assistenten eine einfache Frage/Smalltalk (EINFACH) oder echte Arbeit wie Code schreiben, Dateien ändern, Fehler suchen, planen (ARBEIT)?\n\n${t.slice(0, 2000)}`,
              ['EINFACH', 'ARBEIT'],
              { model: KLEIN },
            )
            .catch(() => undefined)) === 'EINFACH'
            ? 'klein'
            : 'gross')
    }

    letzteWahl = wahl
    wahlProTurn.set(e.turnId, wahl)
    return next(e)
  })

  // Jeder Schritt, im Chat und in jedem Agenten: Anzeige setzen;
  // im Chat bei Wahl „klein“ an Haiku schicken.
  on('turn.step', async function* ($, e, next) {
    const istChat = e.agentId === undefined
    const klein = istChat && wahlProTurn.get(e.turnId) === 'klein'
    const schritt = klein ? { ...e, model: KLEIN } : e

    const name = anzeigeName(schritt.model)
    if (istChat) chatAktiv = name
    else agenten.set(e.agentId as string, name)
    zeigen($)
    const r = yield* next(schritt)
    if (r.usage?.model) {
      const echt = anzeigeName(r.usage.model)
      zuletzt = `${echt}${istChat ? ' (Chat)' : ' (Agent)'}`
      if (istChat) chatAktiv = echt
      else if (agenten.has(e.agentId as string)) agenten.set(e.agentId as string, echt)
      zeigen($)
    }
    return r
  })

  // In einer Haiku-Antwort darf Haiku keine Arbeit verteilen.
  on('tool.call', async ($, e, next) => {
    const istChat = (e as { agentId?: string }).agentId === undefined
    const verteilt = e.tool === 'Agent' || e.tool === 'Workflow'
    if (istChat && verteilt && [...wahlProTurn.values()].includes('klein')) {
      return {
        deny:
          'Modell-Weiche: Diese Antwort läuft auf dem kleinen Modell, das keine Agenten verteilt. Sag dem Nutzer in einem Satz, dass dafür das große Modell ran muss (z. B. „/weiche gross“ oder Nachricht mit klarer Arbeitsanweisung).',
      }
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) {
      wahlProTurn.delete(e.turnId)
      chatAktiv = undefined
      if (e.usage?.model) zuletzt = `${anzeigeName(e.usage.model)} (Chat)`
    } else agenten.delete(e.agentId)
    zeigen($)
    return r
  })
}
