import type { Actions, PageServerLoad } from 'eigen-sdk/official/ui/types'
import { readerLocale } from 'eigen-sdk/official'
import { ContactsError, sayMsg } from '../../../../../errors'
import type { ImportPreview } from '../../../../../types'
import {
  contactsAction,
  contactsLoad,
  formShared,
  liveContactsDeps,
  personActor,
} from '../../../../../http'
import {
  contactTags,
  importContacts,
  previewImport,
  visibilityDefaults,
} from '../../../../../service'

/**
 * /m/email/people/import: contacts from a vCard (.vcf) or CSV file. The file
 * is read in the browser (a CSV's columns are mapped by the person); the
 * server previews (nothing saved: new, already known by email, not
 * importable) and imports only what the person then confirms.
 */
export const load = (async (event) => {
  const { locals } = event
  const actor = personActor(locals.user)
  // Only people in the company (contactTags checks); the visibility the import will use unless changed.
  return contactsLoad(event, async () => {
    const d = await liveContactsDeps()
    const [tags, defaults] = await Promise.all([
      contactTags(d, actor),
      visibilityDefaults(d, actor),
    ])
    return { tags, visibility: defaults.effective }
  })
}) satisfies PageServerLoad

/** The candidates the page sends (JSON in one form field). */
function candidatesField(form: FormData): unknown {
  const raw = form.get('candidates')
  if (typeof raw !== 'string') throw new ContactsError('invalid', { key: 'contacts_err_import_none_sent' })
  try {
    return JSON.parse(raw)
  } catch {
    throw new ContactsError('invalid', { key: 'contacts_err_import_unreadable' })
  }
}

/** A row's reason it can't be imported, said in the reader's language. */
function inReaderLanguage(p: ImportPreview, locale: Awaited<ReturnType<typeof readerLocale>>): ImportPreview {
  return {
    ...p,
    rows: p.rows.map((r) => {
      if (r.status !== 'invalid') return r
      const { message, ...row } = r
      return message ? { ...row, error: sayMsg(message, locale) } : row
    }),
  }
}

export const actions = {
  preview: async (event) => {
    const { locals, request } = event
    const actor = personActor(locals.user)
    const form = await request.formData()
    return contactsAction(event, 'preview', async () => ({
      action: 'preview' as const,
      preview: inReaderLanguage(
        await previewImport(await liveContactsDeps(), actor, candidatesField(form)),
        await readerLocale(event),
      ),
    }))
  },
  import: async (event) => {
    const { locals, request } = event
    const actor = personActor(locals.user)
    const form = await request.formData()
    return contactsAction(event, 'import', async () => {
      const shared = formShared(form)
      const out = await importContacts(
        await liveContactsDeps(),
        actor,
        candidatesField(form),
        shared === undefined ? {} : { shared },
      )
      return {
        action: 'import' as const,
        imported: out.created.map((c) => ({ id: c.id, name: c.name })),
        skipped: out.skipped.length,
      }
    })
  },
} satisfies Actions
