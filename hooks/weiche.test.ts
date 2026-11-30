import { expect, test } from 'claude-code/testing'

let n = 0
function aufbau(on: any, sitzungsModell: string, ordner = 'C:/irgendwo') {
  const st = { gesehen: '', status: [] as (string | undefined)[] }
  on('session.model', () => ({ value: sitzungsModell }))
  on('session.root', () => ({ value: ordner }))
  on('model.classify', () => ({ value: 'ARBEIT' }))
  on('ui.status', (_: any, e: any) => { st.status.push(e.text ?? e); return { value: undefined } })
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.step', async function* (_: any, e: any) {
    st.gesehen = e.model
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
  })
  return st
}

async function frage($: any, text: string, agentId?: string, model = 'claude-sonnet-5-5') {
  const turnId = 't' + ++n
  await $.turn.start({ text, turnId, ...(agentId ? { agentId } : {}) })
  const it = $.turn.step({ turnId, index: 0, model, messageCount: 1, ...(agentId ? { agentId } : {}) })
  if (it && typeof it[Symbol.asyncIterator] === 'function') { for await (const _ of it) { /* leer */ } } else await it
}

test('Sonnet-Sitzung: einfache Frage geht an Haiku', async ($, on) => {
  const st = aufbau(on, 'claude-sonnet-5-5')
  await frage($, 'Wie spät ist es?')
  expect(st.gesehen).toBe('haiku')
})

test('Sonnet-Sitzung: echte Arbeit bleibt groß', async ($, on) => {
  const st = aufbau(on, 'claude-sonnet-5-5')
  await frage($, 'Bau mir ein Script, das Dateien umbenennt')
  expect(st.gesehen).toBe('claude-sonnet-5-5')
})

test('Fable-Sitzung: einfache Frage geht trotzdem an Haiku', async ($, on) => {
  const st = aufbau(on, 'claude-fable-5-2')
  await frage($, 'Wie spät ist es?', undefined, 'claude-fable-5-2')
  expect(st.gesehen).toBe('haiku')
})

test('Agent behält sein Modell und wird angezeigt', async ($, on) => {
  const st = aufbau(on, 'claude-sonnet-5-5')
  await frage($, 'Wie spät ist es?', 'a1', 'claude-opus-5-5')
  expect(st.gesehen).toBe('claude-opus-5-5')
  expect(st.status.map(String).some(s => s.includes('Opus 5.5 (Agent)'))).toBe(true)
})

test('Hintergrund-Agent bleibt sichtbar, während der Chat wartet', async ($, on) => {
  const st = aufbau(on, 'claude-fable-5-2')
  await frage($, 'Wie spät ist es?', 'bg1', 'claude-sonnet-5-5')
  const letzte = String(st.status[st.status.length - 1])
  expect(letzte).toContain('Im Hintergrund arbeitet')
  expect(letzte).toContain('Sonnet 5.5 (Agent)')
})
