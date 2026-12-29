import { describe, expect, it } from 'vitest'
import { attentionOf, daysUntil, type PipelineStage } from './types'

const today = '2026-12-29'
const contact = (stage: PipelineStage, nextFollowUpOn: string | null, nextStep: string | null = 'Send the deck') => ({ stage, nextFollowUpOn, nextStep })

describe('attentionOf: what a contact needs now (wish bb63281c)', () => {
  it('a follow-up day before today is overdue, today is due today, later is fine; in every list', () => {
    for (const stage of ['next', 'waiting', 'keep_in_touch', 'inbox'] as const) {
      expect(attentionOf(contact(stage, '2026-12-28'), today)).toBe('overdue')
      expect(attentionOf(contact(stage, today), today)).toBe('due_today')
      expect(attentionOf(contact(stage, '2026-12-30'), today)).toBeNull()
      expect(attentionOf(contact(stage, null), today)).toBeNull()
    }
  })

  it('our move without a next step says so; the other lists need none', () => {
    expect(attentionOf(contact('next', null, null), today)).toBe('no_next_step')
    expect(attentionOf(contact('next', '2027-01-05', null), today)).toBe('no_next_step')
    for (const stage of ['waiting', 'keep_in_touch', 'inbox'] as const) expect(attentionOf(contact(stage, null, null), today)).toBeNull()
  })

  it('the day comes before the missing step: one answer', () => {
    expect(attentionOf(contact('next', '2026-12-01', null), today)).toBe('overdue')
    expect(attentionOf(contact('next', today, null), today)).toBe('due_today')
  })

  it('counts whole days, across a year', () => {
    expect(daysUntil('2026-12-26', today)).toBe(-3)
    expect(daysUntil(today, today)).toBe(0)
    expect(daysUntil('2027-01-02', today)).toBe(4)
  })
})
