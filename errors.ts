import type { Locale } from 'eigen-sdk/official'
import { contactsMessages, type ContactsMessageKey } from './messages'

/** A sentence a person reads, kept as its catalog key so it is said in the reader's language. */
export type ContactsMsg = { key: ContactsMessageKey; params?: Record<string, string | number | ContactsMsg> }

/** The sentence in `locale` (parameters that are sentences themselves are said in it too). */
export function sayMsg(msg: ContactsMsg, locale: Locale): string {
  const params: Record<string, string | number> = {}
  for (const [k, v] of Object.entries(msg.params ?? {})) params[k] = typeof v === 'object' ? sayMsg(v, locale) : v
  return contactsMessages.t(msg.key, locale, params)
}

/** Contacts failures with their HTTP meaning (http.ts maps them). */
export class ContactsError extends Error {
  /** The person's sentence as a catalog key; null for contract errors only developers and agents read (English). */
  readonly msg: ContactsMsg | null
  constructor(
    readonly code: 'invalid' | 'not_found' | 'forbidden' | 'unavailable' | 'upstream',
    message: string | ContactsMsg,
    options?: { cause?: unknown },
  ) {
    super(typeof message === 'string' ? message : sayMsg(message, 'en'), options)
    this.msg = typeof message === 'string' ? null : message
    this.name = 'ContactsError'
  }

  /** What the person reads, in their language. */
  say(locale: Locale): string {
    return this.msg ? sayMsg(this.msg, locale) : this.message
  }

  /** The same failure, its message in `locale` (for a tool's caller). */
  in(locale: Locale): ContactsError {
    return new ContactsError(this.code, this.say(locale), { cause: this })
  }
}

export const ERROR_STATUS: Record<ContactsError['code'], number> = {
  invalid: 400,
  forbidden: 403,
  not_found: 404,
  /** No company AI provider for "Tell me about them". */
  unavailable: 503,
  /** The AI provider refused, or its answer couldn't be read. */
  upstream: 502,
}

/**
 * `contacts.sync` (published/ports.ts): the contact is gone, or no longer shared with the whole team,
 * so the CRM may not write it. Named so the CRM tells it apart from a validation error.
 */
export class ContactsSyncNotFound extends Error {
  constructor(readonly contactId: string) {
    super(`contact ${contactId} is gone or not shared with the whole team`)
    this.name = 'ContactsSyncNotFound'
  }
}
