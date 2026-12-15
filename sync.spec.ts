import { describe, expect, it } from 'vitest'
import { ContactsError, ContactsSyncNotFound } from './errors'
import {
  createContact,
  deleteContact,
  setShared,
  shareContacts,
  syncChangedSince,
  syncGet,
  syncUpdateIdentity,
  updateContact,
} from './service'
import { fixture, user } from './test-fixtures'

/**
 * The port `contacts.sync` (published/ports.ts; CRM C5, plan/phase-crm.md §6): only team-shared
 * contacts, a cursor that never skips or repeats one, identity writes through the service as
 * `service:crm`, nothing written for a patch that changes nothing.
 */

const ana = user('ana')

const notFound = (err: unknown) => err instanceof ContactsSyncNotFound && err.name === 'ContactsSyncNotFound'

describe('contacts.sync: only contacts shared with the whole team', () => {
  it('reads, gets and writes team-shared contacts only — never a private one or one shared with some people', async () => {
    const f = fixture()
    const team = await createContact(f.deps, ana, { name: 'Team' }, { shared: true })
    const secret = await createContact(f.deps, ana, { name: 'Secret' }, { shared: false })
    const someone = await createContact(f.deps, ana, { name: 'For Ben' }, { shared: false })
    await shareContacts(f.deps, ana, [someone.id], { userIds: ['ben'] })

    expect((await syncChangedSince(f.deps, null, 10)).map((e) => e.name)).toEqual(['Team'])
    expect((await syncGet(f.deps, [secret.id, team.id, someone.id])).map((e) => e.id)).toEqual([team.id])

    for (const id of [secret.id, someone.id]) {
      const before = f.store.rows.get(id)!
      await expect(syncUpdateIdentity(f.deps, id, { name: 'Changed' })).rejects.toSatisfy(notFound)
      expect(f.store.rows.get(id)).toEqual(before)
    }
  })

  it('a contact made team-shared shows up after the cursor; one made private is gone for get', async () => {
    const f = fixture()
    const early = await createContact(f.deps, ana, { name: 'Early' }, { shared: true })
    const later = await createContact(f.deps, ana, { name: 'Later' }, { shared: false })
    const [first] = await syncChangedSince(f.deps, null, 10)
    const cursor = { updatedAt: first!.updatedAt, id: first!.id }
    expect(await syncChangedSince(f.deps, cursor, 10)).toEqual([])

    await setShared(f.deps, ana, later.id, true)
    expect((await syncChangedSince(f.deps, cursor, 10)).map((e) => e.name)).toEqual(['Later'])

    await setShared(f.deps, ana, early.id, false)
    expect(await syncGet(f.deps, [early.id])).toEqual([])
  })

  it('answers emails trimmed and lower-cased, every channel in the contact’s order', async () => {
    const f = fixture()
    const c = await createContact(
      f.deps,
      ana,
      {
        name: 'Mara',
        organisation: 'Northwind',
        title: 'Partner',
        channels: [
          { type: 'website', value: 'https://northwind.example' },
          { type: 'email', value: ' Mara@Northwind.Example ' },
        ],
      },
      { shared: true },
    )
    expect(await syncGet(f.deps, [c.id])).toEqual([
      {
        id: c.id,
        name: 'Mara',
        organisation: 'Northwind',
        title: 'Partner',
        channels: [
          { type: 'website', value: 'https://northwind.example' },
          { type: 'email', value: 'mara@northwind.example' },
        ],
        updatedAt: '2026-11-12T09:00:01.000000Z',
      },
    ])
  })
})

describe('contacts.sync: the cursor', () => {
  it('pages oldest first by (updatedAt, id), strictly after the cursor: nothing skipped, nothing repeated', async () => {
    const f = fixture()
    for (const name of ['A', 'B', 'C', 'D', 'E']) await createContact(f.deps, ana, { name }, { shared: true })
    // Two contacts changed in the same instant: the id decides, so a page boundary between them loses neither.
    const sameAt = new Date('2026-11-12T10:00:00.000Z')
    const ids = [...f.store.rows.keys()]
    for (const id of [ids[3]!, ids[1]!]) f.store.rows.set(id, { ...f.store.rows.get(id)!, updatedAt: sameAt })

    const seen: string[] = []
    let cursor: { updatedAt: string; id: string } | null = null
    for (let page = 0; page < 10; page++) {
      const entries = await syncChangedSince(f.deps, cursor, 2)
      if (entries.length === 0) break
      seen.push(...entries.map((e) => e.name))
      const last = entries.at(-1)!
      cursor = { updatedAt: last.updatedAt, id: last.id }
    }
    expect(seen).toEqual(['A', 'C', 'E', 'B', 'D'])
  })

  it('answers updatedAt to the microsecond (six digits) and takes a millisecond cursor as the same instant', async () => {
    const f = fixture()
    await createContact(f.deps, ana, { name: 'A' }, { shared: true })
    const b = await createContact(f.deps, ana, { name: 'B' }, { shared: true })
    const all = await syncChangedSince(f.deps, null, 10)
    for (const e of all) expect(e.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/)
    const a = all[0]!
    const ms = a.updatedAt.replace(/000Z$/, 'Z')
    expect((await syncChangedSince(f.deps, { updatedAt: ms, id: a.id }, 10)).map((e) => e.id)).toEqual([b.id])
  })

  it('refuses a limit outside 1–500 and a cursor it did not answer', async () => {
    const f = fixture()
    for (const limit of [0, 501, 1.5, Number.NaN]) {
      await expect(syncChangedSince(f.deps, null, limit)).rejects.toBeInstanceOf(ContactsError)
    }
    expect(await syncChangedSince(f.deps, null, 500)).toEqual([])
    await expect(syncChangedSince(f.deps, { updatedAt: 'yesterday', id: '00000000-0000-4000-8000-000000000001' }, 10)).rejects.toBeInstanceOf(
      ContactsError,
    )
    await expect(syncChangedSince(f.deps, { updatedAt: '2026-11-12T09:00:00.000Z', id: 'nope' }, 10)).rejects.toBeInstanceOf(ContactsError)
  })

  it('get takes at most 500 ids, answers in the order asked, each once', async () => {
    const f = fixture()
    const a = await createContact(f.deps, ana, { name: 'A' }, { shared: true })
    const b = await createContact(f.deps, ana, { name: 'B' }, { shared: true })
    expect((await syncGet(f.deps, [b.id, a.id, b.id])).map((e) => e.name)).toEqual(['B', 'A'])
    expect(await syncGet(f.deps, [])).toEqual([])
    await expect(syncGet(f.deps, Array.from({ length: 501 }, () => a.id))).rejects.toBeInstanceOf(ContactsError)
  })
})

describe('contacts.sync: identity writes', () => {
  it('a channel type in the patch replaces all its channels where the first stood; other types keep their place', async () => {
    const f = fixture()
    const c = await createContact(
      f.deps,
      ana,
      {
        name: 'Mara',
        channels: [
          { type: 'website', value: 'https://northwind.example' },
          { type: 'email', value: 'old@northwind.example' },
          { type: 'phone', value: '+49 30 1' },
          { type: 'email', value: 'second@northwind.example' },
          { type: 'linkedin', value: 'https://linkedin.com/in/mara' },
        ],
      },
      { shared: true },
    )
    const out = await syncUpdateIdentity(f.deps, c.id, { channels: { email: ['new@northwind.example', 'two@northwind.example'], phone: [] } })
    expect(out.channels).toEqual([
      { type: 'website', value: 'https://northwind.example' },
      { type: 'email', value: 'new@northwind.example' },
      { type: 'email', value: 'two@northwind.example' },
      { type: 'linkedin', value: 'https://linkedin.com/in/mara' },
    ])

    // A type the contact had none of is appended.
    const again = await syncUpdateIdentity(f.deps, c.id, { channels: { phone: ['+49 30 2'] } })
    expect(again.channels.at(-1)).toEqual({ type: 'phone', value: '+49 30 2' })
    expect(again.channels).toHaveLength(5)
  })

  it('writes through the service as service:crm and answers the contact as it is afterwards', async () => {
    const f = fixture()
    const c = await createContact(f.deps, ana, { name: 'Mara', organisation: 'Northwind' }, { shared: true })
    const before = f.store.rows.get(c.id)!.updatedAt
    const out = await syncUpdateIdentity(f.deps, c.id, { name: 'Mara Voss', organisation: null, title: 'Partner' })
    expect(out).toMatchObject({ name: 'Mara Voss', organisation: null, title: 'Partner' })
    expect(f.store.rows.get(c.id)!.updatedAt.getTime()).toBeGreaterThan(before.getTime())
    expect(f.events.at(-1)).toEqual({
      type: 'contacts.updated',
      principalId: 'service:crm',
      payload: { id: c.id, fields: ['name', 'organisation', 'title'] },
    })
    // The service's limits hold for the CRM too.
    await expect(syncUpdateIdentity(f.deps, c.id, { name: '  ' })).rejects.toBeInstanceOf(ContactsError)
    await expect(syncUpdateIdentity(f.deps, c.id, { title: 'x'.repeat(201) })).rejects.toBeInstanceOf(ContactsError)
  })

  it('a patch that changes nothing writes nothing: updatedAt stays, no event', async () => {
    const f = fixture()
    const c = await createContact(
      f.deps,
      ana,
      {
        name: 'Mara',
        organisation: 'Northwind',
        channels: [
          { type: 'email', value: 'Mara@Northwind.example' },
          { type: 'phone', value: '+49 30 1' },
        ],
      },
      { shared: true },
    )
    const row = f.store.rows.get(c.id)!
    const events = f.events.length
    const out = await syncUpdateIdentity(f.deps, c.id, {
      name: ' Mara ',
      organisation: 'Northwind',
      title: '',
      channels: { email: ['mara@northwind.example'], phone: ['+49 30 1'], linkedin: [] },
    })
    expect(f.store.rows.get(c.id)).toEqual(row)
    expect(f.events).toHaveLength(events)
    expect(out.updatedAt).toBe(row.updatedAt.toISOString().replace(/Z$/, '000Z'))
    // The stored spelling of an email that only differs in case stays.
    expect(f.store.rows.get(c.id)!.channels[0]).toEqual({ type: 'email', value: 'Mara@Northwind.example' })
    expect(await syncUpdateIdentity(f.deps, c.id, {})).toEqual(out)
  })

  it('refuses fields and channel types the CRM does not write', async () => {
    const f = fixture()
    const c = await createContact(f.deps, ana, { name: 'Mara' }, { shared: true })
    await expect(syncUpdateIdentity(f.deps, c.id, { tags: ['x'] } as never)).rejects.toBeInstanceOf(ContactsError)
    await expect(syncUpdateIdentity(f.deps, c.id, { channels: { website: ['https://x.example'] } } as never)).rejects.toBeInstanceOf(
      ContactsError,
    )
  })

  it('throws ContactsSyncNotFound for a contact that is gone, never existed, or is no longer team-shared', async () => {
    const f = fixture()
    const gone = await createContact(f.deps, ana, { name: 'Gone' }, { shared: true })
    await deleteContact(f.deps, ana, gone.id)
    await expect(syncUpdateIdentity(f.deps, gone.id, { name: 'X' })).rejects.toSatisfy(notFound)
    await expect(syncUpdateIdentity(f.deps, '00000000-0000-4000-8000-0000000000ff', { name: 'X' })).rejects.toSatisfy(notFound)

    const unshared = await createContact(f.deps, ana, { name: 'Unshared' }, { shared: true })
    await setShared(f.deps, ana, unshared.id, false)
    await expect(syncUpdateIdentity(f.deps, unshared.id, { name: 'X' })).rejects.toSatisfy(notFound)
    // A person's own edits still work on it: only the CRM no longer sees it.
    await expect(updateContact(f.deps, ana, unshared.id, { name: 'Mine' })).resolves.toMatchObject({ name: 'Mine' })
  })
})
