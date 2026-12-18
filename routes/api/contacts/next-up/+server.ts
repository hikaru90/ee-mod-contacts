import type { RequestHandler } from 'eigen-sdk/official/ui/types'
import { contactsNextUpResponse } from '../../../../http'

/**
 * "Next up" on the Contacts and Pipeline pages: the assistant's pick of who to
 * write to next, `{ nextUp }`. GET reuses a fresh pick (a few hours, same day);
 * POST asks the AI again ("Suggest again"). No company AI provider → 503; the
 * provider failing or an unreadable answer (after retries) → 502.
 */
export const GET: RequestHandler = (event) =>
  contactsNextUpResponse(event.locals.user, { refresh: false }, event)
export const POST: RequestHandler = (event) =>
  contactsNextUpResponse(event.locals.user, { refresh: true }, event)
