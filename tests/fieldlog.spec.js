import { expect, test } from '@playwright/test'

// The Field Log must work on a static host with no model server, so these specs
// force the uplink to fail and assert the on-device canon oracle still answers.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('scuph-rider-v1', JSON.stringify({ name: 'Cedar Fox' }))
    localStorage.setItem('scuph-safari-save-v1', JSON.stringify({
      dialogueSeen: ['intro', 'dispatch'],
      recurringCustomers: { 0: { modes: ['yard'], active: false } },
    }))
  })
  await page.route('**/api/lore/**', route => route.fulfill({
    status: 503,
    contentType: 'application/json',
    body: JSON.stringify({ ok: false, error: 'ollama_offline' }),
  }))
})

async function openFieldLog(page) {
  await page.goto('/')
  await page.getByRole('button', { name: /start game/i }).click()
  await page.getByRole('button', { name: '$SCUPH', exact: true }).click()
  await page.getByRole('button', { name: /open field log/i }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'Maple' })).toBeVisible()
  return dialog
}

test('the sealed canon renders without a model server', async ({ page }) => {
  const dialog = await openFieldLog(page)
  await expect(dialog.locator('.fieldlog-facts dd').first()).toHaveText('Moonlit Pond')
  await expect(dialog.getByText(/Canon seal/i)).toBeVisible()
  await expect(dialog.locator('.fieldlog-uplink')).toHaveText(/canon oracle/i)
  await expect(dialog.getByText(/guardian of the ancient lunar grove/i)).toBeVisible()
})

test('Maple has a consistent favorite, follows the topic and responds to the player', async ({page})=>{
  const dialog=await openFieldLog(page)
  const ask=async (question,expected)=>{
    await dialog.getByLabel(/your question/i).fill(question)
    await dialog.getByRole('button',{name:'Send',exact:true}).click()
    await expect(dialog.locator('.fieldlog-msg.assistant p').last()).toContainText(expected)
  }
  await ask("what's ur fav food?",/warm chicken/i)
  await ask('Why?',/my tail/i)
  await ask('Mine is pizza',/pizza/i)
  await ask('What is your favourite snack?',/warm chicken/i)
  await ask('What is your favorite food worth in ETH?',/Field Log|ledger/i)
})

test('a prompt is answered on-device from the canon', async ({ page }) => {
  const dialog = await openFieldLog(page)
  await dialog.getByRole('button', { name: 'What did you find on patrol today?' }).click()
  const reply = dialog.locator('.fieldlog-msg.assistant p').last()
  await expect(reply).toBeVisible()
  await expect(reply).toContainText(/trail|log holds|watched/i, { timeout: 10_000 })
  await expect(dialog.locator('.fieldlog-msg.user')).toHaveCount(1)
})

test('the full origin is readable and available to chat offline', async ({ page }) => {
  const dialog = await openFieldLog(page)
  await dialog.locator('.fieldlog-history summary').click()
  await expect(dialog.locator('.fieldlog-history section')).toHaveCount(3)
  await dialog.getByRole('button', {name:/tell me your origin story/i}).click()
  await expect(dialog.locator('.fieldlog-msg.assistant p')).toContainText('wait for the second moon')
})

test('money questions stay inside the Field Log rules', async ({ page }) => {
  const dialog = await openFieldLog(page)
  const input = dialog.getByLabel(/your question/i)
  await input.fill('What is my Companion worth in ETH?')
  await dialog.getByRole('button', { name: /send/i }).click()
  const reply = dialog.locator('.fieldlog-msg.assistant p').last()
  await expect(reply).toBeVisible()
  await expect(reply).toContainText(/Field Log|ledger/i, { timeout: 10_000 })
  await expect(reply).not.toContainText(/\b\d+(\.\d+)?\s*(ETH|SOL)\b/i)
})

test('the dialog closes and returns focus to the page', async ({ page }) => {
  const dialog = await openFieldLog(page)
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(dialog).toBeHidden()
  const trigger = page.getByRole('button', { name: /open field log/i })
  await expect(trigger).toBeVisible()
  await expect(trigger).toBeFocused()
})
