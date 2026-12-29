import type { PipelineStage } from '../types'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-svelte'
import { page } from 'vitest/browser'
import { contactsMessages } from '../messages'
import { STAGE_TONE } from './labels'
import StatusLabel from './status-label.svelte'

const today = '2026-12-29'
const show = (nextFollowUpOn: string | null, nextStep: string | null = 'Call', stage: PipelineStage = 'next') =>
  render(StatusLabel, { today, contact: { stage, nextFollowUpOn, nextStep } })

describe('status-label.svelte (wish bb63281c)', () => {
  it.each([
    ['2026-12-26', 'Call', 'overdue', 'Overdue by 3 days'],
    ['2026-12-28', 'Call', 'overdue', 'Overdue by 1 day'],
    [today, 'Call', 'due_today', 'Due today'],
    [null, null, 'no_next_step', 'No next step'],
  ])('follow-up %s, step %s: %s in words', async (on, step, attention, words) => {
    show(on, step)
    const label = page.getByTestId('contact-attention')
    await expect.element(label).toHaveTextContent(new RegExp(`^${words}$`))
    await expect.element(label).toHaveAttribute('data-attention', attention)
  })

  it('shows nothing when all is fine', async () => {
    show('2027-01-05')
    await expect.element(page.getByTestId('contact-attention')).not.toBeInTheDocument()
  })

  it('says it in German', () => {
    const de = (key: (typeof contactsMessages.keys)[number], count = 0) => contactsMessages.t(key, 'de', { count })
    expect(de('contacts_attention_overdue_one', 1)).toBe('Seit 1 Tag überfällig')
    expect(de('contacts_attention_overdue_other', 3)).toBe('Seit 3 Tagen überfällig')
    expect(de('contacts_attention_due_today')).toBe('Heute fällig')
    expect(de('contacts_attention_no_next_step')).toBe('Kein nächster Schritt')
  })

  it('no stage uses a colour kept for attention (red, orange, yellow)', () => {
    for (const tone of Object.values(STAGE_TONE)) expect(tone).not.toMatch(/coral|yellow|priority|deadline/)
  })
})
