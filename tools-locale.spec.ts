import { describe, expect, it } from 'vitest'
import type { ToolContext } from 'eigen-sdk/official'
import { bindTestReaderLocale } from 'eigen-sdk/official/test-kernel'
import { createContact } from './service'
import { fixture, user } from './test-fixtures'
import { createContactsTools } from './tools'

const humanCtx = (id: string): ToolContext => ({ principal: { id, kind: 'human', roles: ['member'] }, requestId: 'r1' })
const agentCtx: ToolContext = { principal: { id: 'orchestrator', kind: 'agent', roles: ['admin', 'agent'] }, requestId: 'r2' }

async function setup() {
  const f = fixture()
  const bensPrivate = await createContact(f.deps, user('ben'), { name: 'Jon Park' })
  const tools = Object.fromEntries(
    createContactsTools({ deps: async () => f.deps, agentPerson: async () => null, today: () => '2026-11-12' }).map((t) => [t.name, t]),
  )
  return { tools, bensPrivate }
}

describe('contacts tools: refusals in the caller’s language (coreApi 1.12.0)', () => {
  it('a person who reads German is refused in German; an agent in the company’s language', async () => {
    bindTestReaderLocale('en', { people: { ana: 'de' }, company: 'de' })
    const { tools, bensPrivate } = await setup()
    await expect(tools['contacts.get']!.handler(humanCtx('ana'), { id: bensPrivate.id })).rejects.toThrow('Kontakt nicht gefunden')
    await expect(tools['contacts.set_company_default_visibility']!.handler(humanCtx('ana'), { visibility: 'team' })).rejects.toThrow(
      'Nur der Inhaber der Firma und Admins legen den Firmenstandard fest.',
    )
    await expect(tools['contacts.set_my_default_visibility']!.handler(agentCtx, { visibility: 'team' })).rejects.toThrow(
      'Ihren Standard legt eine Person selbst fest, nicht der Agent.',
    )
  })

  it('an English reader keeps the English sentence', async () => {
    bindTestReaderLocale('en')
    const { tools, bensPrivate } = await setup()
    await expect(tools['contacts.get']!.handler(humanCtx('ana'), { id: bensPrivate.id })).rejects.toThrow('contact not found')
  })
})
