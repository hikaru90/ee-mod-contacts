<script lang="ts">
  import { Badge } from 'eigen-sdk/official/ui'
  import { attentionOf, daysUntil, type AttentionFacts } from '../types'
  import { ATTENTION_LABEL, ATTENTION_TONE } from './labels'

  /** What a contact needs now (overdue, due today, no next step), as a coloured label with its words; nothing when all is fine. */
  let { contact, today }: { contact: AttentionFacts; today: string } = $props()
  const attention = $derived(attentionOf(contact, today))
  const daysLate = $derived(contact.nextFollowUpOn === null ? 0 : -daysUntil(contact.nextFollowUpOn, today))
</script>

{#if attention}
  {@const tone = ATTENTION_TONE[attention]}
  <Badge
    variant="outline"
    style="font-family: var(--font-sans); border-color: transparent; background-color: color-mix(in oklab, {tone} 18%, var(--card)); color: color-mix(in oklab, {tone} 45%, var(--foreground))"
    data-testid="contact-attention"
    data-attention={attention}>{ATTENTION_LABEL[attention](daysLate)}</Badge
  >
{/if}
