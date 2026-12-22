<script lang="ts">
  import type { load, actions } from './+page.server'
  import { RadioGroup, enhance, resolve, ErrorNotice, SectionHeader, Button, shownErrorOf, docTitle } from 'eigen-sdk/official/ui'
  import type { PageProps } from 'eigen-sdk/official/ui/types'
  import { m } from '../../../../../ui/m'
  import { VISIBILITY_LABEL } from '../../../../../ui/labels'

  /**
   * Contacts settings: who sees a new contact by default. Your own choice wins
   * over the company's; with neither, new contacts are private.
   */
  let { data, form }: PageProps<typeof load, typeof actions> = $props()

  const d = $derived(data.defaults)
  const companyLabel = $derived(VISIBILITY_LABEL[d.company ?? 'private']())
  const mineError = $derived(
    form && 'action' in form && form.action === 'mine' ? shownErrorOf(form) : null,
  )
  const companyError = $derived(
    form && 'action' in form && form.action === 'company' ? shownErrorOf(form) : null,
  )
  /**
   * Your own choice, 'company' = follow the company (posted as an empty `visibility`; the radio group
   * needs a value of its own for it, or the arrow keys don't choose). A save brings the stored one back.
   */
  let mine = $derived<string>(d.person ?? 'company')
  let company = $derived<string>(d.company ?? 'private')
  const savedFor = (action: string) => form && 'saved' in form && form.action === action
</script>

<svelte:head><title>{docTitle(m.contacts_settings_title(), m.contacts_title())}</title></svelte:head>

<a class="text-sm text-muted-foreground hover:text-foreground" href={resolve('/m/email/people')}
  >{m.contacts_back_to_all()}</a
>
<div class="mt-3">
  <SectionHeader
    title={m.contacts_settings_title()}
    description={m.contacts_settings_description()}
    testid="contacts-settings-header"
  />
</div>

<div class="mt-6 grid max-w-2xl gap-8">
  <form
    method="POST"
    action="?/mine"
    use:enhance
    class="grid gap-3"
    data-testid="contacts-default-mine"
  >
    <fieldset class="grid gap-2">
      <legend class="text-sm font-medium">{m.contacts_settings_mine_legend()}</legend>
      <input type="hidden" name="visibility" value={mine === 'company' ? '' : mine} />
      <RadioGroup.Root bind:value={mine} aria-label={m.contacts_settings_mine_legend()}>
        <label class="flex items-start gap-2 text-sm">
          <RadioGroup.Item value="company" class="mt-0.5" />
          <span
            >{m.contacts_settings_follow_company()} <span class="text-muted-foreground">({companyLabel})</span
            ></span
          >
        </label>
        <label class="flex items-start gap-2 text-sm">
          <RadioGroup.Item value="private" class="mt-0.5" />
          <span
            >{m.memory_private_label()} <span class="block text-xs text-muted-foreground"
              >{m.contacts_settings_private_hint()}</span
            ></span
          >
        </label>
        <label class="flex items-start gap-2 text-sm">
          <RadioGroup.Item value="team" class="mt-0.5" />
          <span
            >{m.contacts_visibility_team()} <span class="block text-xs text-muted-foreground"
              >{m.contacts_team_hint()}</span
            ></span
          >
        </label>
      </RadioGroup.Root>
    </fieldset>
    <p class="text-xs text-muted-foreground" data-testid="contacts-default-effective">
      {m.contacts_settings_effective()} <span class="font-medium text-foreground"
        >{VISIBILITY_LABEL[d.effective]()}</span
      >.
    </p>
    {#if mineError}<ErrorNotice {...mineError} />{/if}
    <div class="flex items-center gap-3">
      <Button type="submit" data-testid="contacts-default-mine-save">{m.graph_save()}</Button>
      {#if savedFor('mine')}<span class="text-xs text-muted-foreground" role="status">{m.notes_saved()}</span
        >{/if}
    </div>
  </form>

  {#if data.canSetCompany}
    <form
      method="POST"
      action="?/company"
      use:enhance
      class="grid gap-3 border-t border-border pt-6"
      data-testid="contacts-default-company"
    >
      <fieldset class="grid gap-2">
        <legend class="text-sm font-medium">{m.contacts_settings_company_legend()}</legend>
        <p class="text-xs text-muted-foreground">
          {m.contacts_settings_company_hint()}
        </p>
        <RadioGroup.Root name="visibility" bind:value={company} aria-label={m.contacts_settings_company_legend()}>
          <label class="flex items-center gap-2 text-sm">
            <RadioGroup.Item value="private" />
            {m.memory_private_label()}
          </label>
          <label class="flex items-center gap-2 text-sm">
            <RadioGroup.Item value="team" />
            {m.contacts_visibility_team()}
          </label>
        </RadioGroup.Root>
      </fieldset>
      {#if companyError}<ErrorNotice {...companyError} />{/if}
      <div class="flex items-center gap-3">
        <Button type="submit" variant="outline" data-testid="contacts-default-company-save"
          >{m.contacts_settings_save_company()}</Button
        >
        {#if savedFor('company')}<span class="text-xs text-muted-foreground" role="status"
            >{m.notes_saved()}</span
          >{/if}
      </div>
    </form>
  {/if}
</div>
