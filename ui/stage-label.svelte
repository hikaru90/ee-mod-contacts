<script lang="ts">
  import { Badge } from 'eigen-sdk/official/ui'
  import type { PipelineStage } from '../types'
  import { STAGE_LABEL, STAGE_TONE } from './labels'

  /** Where a contact stands, as a coloured label with its words (the colour is never the only sign). */
  let { stage }: { stage: PipelineStage } = $props()
  const tone = $derived(STAGE_TONE[stage])
</script>

<Badge
  variant="outline"
  style="font-family: var(--font-sans); border-color: transparent; background-color: color-mix(in oklab, {tone} 18%, var(--card)); color: color-mix(in oklab, {tone} 45%, var(--foreground))"
  data-testid="contact-stage"
  data-stage={stage}>{STAGE_LABEL[stage].label()}</Badge
>
