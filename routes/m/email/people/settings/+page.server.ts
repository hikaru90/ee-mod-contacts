import type { Actions, PageServerLoad } from 'eigen-sdk/official/ui/types'
import { contactsAction, contactsLoad, liveContactsDeps, personActor } from '../../../../../http'
import {
  contactSettings,
  setCompanyDefaultVisibility,
  setMyDefaultVisibility,
} from '../../../../../service'

/**
 * /m/email/people/settings (Contribute 9d28020a): who sees a new contact by
 * default — your own choice (Private, Whole team, or the company's), and for
 * the owner and admins the company-wide default. Yours wins over the company's;
 * with neither set, new contacts are private. Applies to contacts added by
 * hand, by import and by the agent.
 */
export const load = (async (event) => {
  const { locals } = event
  const actor = personActor(locals.user)
  return contactsLoad(event, async () => contactSettings(await liveContactsDeps(), actor))
}) satisfies PageServerLoad

const field = (form: FormData) => {
  const v = form.get('visibility')
  return typeof v === 'string' ? v : null
}

export const actions = {
  mine: async (event) => {
    const { locals, request } = event
    const actor = personActor(locals.user)
    const form = await request.formData()
    return contactsAction(event, 'mine', async () => {
      await setMyDefaultVisibility(await liveContactsDeps(), actor, field(form))
      return { action: 'mine' as const, saved: true }
    })
  },
  company: async (event) => {
    const { locals, request } = event
    const actor = personActor(locals.user)
    const form = await request.formData()
    return contactsAction(event, 'company', async () => {
      await setCompanyDefaultVisibility(await liveContactsDeps(), actor, field(form))
      return { action: 'company' as const, saved: true }
    })
  },
} satisfies Actions
