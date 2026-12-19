// From the project root after node preview/build.cjs, using Playwright with Chromium.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const path = require('node:path')

async function review(browser, width, colorScheme) {
  const page = await browser.newPage({
    viewport: { width, height: 920 }, colorScheme, timezoneId: 'Asia/Kolkata'
  })
  const errors = []
  page.setDefaultTimeout(8000)
  page.on('pageerror', err => errors.push(err.message))
  page.on('dialog', dialog => dialog.accept())
  const click = text => page.getByText(text, { exact: true }).first().click()
  await page.goto(pathToFileURL(path.resolve('Visitinglink-CRM-Preview.html')).href+'#appointments')
  await page.locator('.job').first().waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0)
  const find = page.getByRole('searchbox', { name: 'Search appointments' })
  await find.fill('arnav')
  assert.equal(await page.locator('.job').count(), 1)
  await find.fill('unmatched')
  await click('Clear filters')
  assert.equal(await page.locator('.job').count(), 12)
  await page.locator('.slotHeader .vlPick').first().click()
  await page.locator('.vlChoose[open]').waitFor()
  const picker = page.locator('.vlChoose[open]')
  assert.equal(await picker.locator('.teamOption').count(), 25)
  await picker.getByRole('searchbox').fill('aman')
  await picker.locator('.teamOption').first().click()
  await picker.getByRole('searchbox').fill('')
  assert.equal(await picker.locator('.teamOption input:checked').count(), 2)
  await picker.locator('.allMembers input').check()
  assert.equal(await picker.locator('.teamOption input:checked').count(), 25)
  assert(await picker.getByText('Save assignment').isVisible())
  assert(await picker.evaluate(e => e.scrollWidth <= e.clientWidth + 1))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(245)
  assert.equal(await page.locator('.jobUpdate').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(72, 75, 83)')
  await page.locator('.jobUpdate').first().click()
  await page.locator('.call-result').waitFor()
  await page.locator('.call-options').getByText('Follow-up', {exact:true}).click()
  await click('Schedule follow-up')
  await page.locator('.call-result').waitFor({ state: 'detached' })
  if (width > 1000) {
    for (const name of ['Dashboard', 'Tasks', 'Bills', 'Team Meeting', 'Packages', 'Clients', 'Collection', 'Team', 'Sales']) {
      await click(name)
    }
    await click('Start Work')
    await click('Save & create customer link')
    await page.locator('#customerPreview').click()
    await click('Phone')
  }
  assert.deepEqual(errors, [])
  await page.close()
  console.log('PASS preview', width, colorScheme)
}
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  try {
    await review(browser, 1440, 'light')
    await review(browser, 390, 'dark')
    await review(browser, 360, 'light')
  } finally {
    await browser.close()
  }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
