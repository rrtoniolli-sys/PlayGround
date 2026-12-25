import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const configPath = join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json')
const config = JSON.parse(readFileSync(configPath, 'utf8'))
const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR

if (!url || !output) {
  console.error('Set CAPTURE_URL and CAPTURE_DIR.')
  process.exit(1)
}

let target
try {
  target = new URL(url)
  if (!['http:', 'https:'].includes(target.protocol)) throw new Error('CAPTURE_URL must use HTTP or HTTPS.')
} catch (error) {
  console.error(`Invalid CAPTURE_URL: ${error.message}`)
  process.exit(1)
}

if (process.platform === 'linux') {
  try {
    process.env.DISPLAY ||= `:${readFileSync(join(runtime, 'display'), 'utf8').trim()}`
  } catch (error) {
    console.error(`Browser display configuration is unavailable: ${error.message}`)
    process.exit(75)
  }
}

const temporary = error => Object.assign(error instanceof Error ? error : new Error(String(error)), { exitCode: 75 })
let browser
let exitCode = 0
try {
  mkdirSync(output, { recursive: true })
  browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }).catch(temporary)
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    let page
    try {
      page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 }).catch(temporary)
      page.setDefaultTimeout(20000)
      const pageErrors = []
      const badResponses = []
      page.on('pageerror', error => pageErrors.push(error.message))
      page.on('response', response => {
        if (response.status() >= 400 && new URL(response.url()).origin === target.origin) {
          badResponses.push({ status: response.status(), url: response.url() })
        }
      })

      let response
      try {
        response = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
      } catch (error) {
        throw temporary(error)
      }
      if (!response) throw temporary(new Error(`Navigation returned no response for ${url}`))
      if (!response.ok()) {
        const status = response.status()
        throw Object.assign(new Error(`Preview returned HTTP ${status} at ${url}`), {
          exitCode: status === 408 || status === 429 || status >= 500 ? 75 : 1
        })
      }

      await page.locator('body').waitFor({ state: 'visible' })
      await page.waitForFunction(() => {
        const canvas = document.querySelector('#board')
        return document.readyState === 'complete' && canvas instanceof HTMLCanvasElement &&
          canvas.width > 0 && canvas.height > 0 && canvas.getBoundingClientRect().width > 0 &&
          document.body.innerText.includes('TETRIS')
      }, null, { timeout: 20000 }).catch(error => {
        throw new Error(`The Tetris game did not render for ${name}: ${error.message}`)
      })
      await page.evaluate(() => document.fonts?.ready)
      if (pageErrors.length) throw new Error(`Page runtime error (${name}): ${pageErrors.join('; ')}`)
      if (badResponses.length) {
        const transientResponse = badResponses.find(item => item.status === 408 || item.status === 429 || item.status >= 500)
        if (transientResponse) throw temporary(new Error(`Temporary preview resource error: HTTP ${transientResponse.status} ${transientResponse.url}`))
        throw new Error(`Preview resource failed (${name}): ${badResponses.map(item => `HTTP ${item.status} ${item.url}`).join('; ')}`)
      }

      const startButton = page.getByRole('button', { name: /^START GAME$/i })
      if (await startButton.isVisible().catch(() => false)) await startButton.click()
      await page.waitForTimeout(300)
      await page.screenshot({ path: join(output, `final-${name}.png`), timeout: 30000 }).catch(error => {
        throw temporary(error)
      })
      console.log(`Saved ${name} capture: ${join(output, `final-${name}.png`)}`)
    } finally {
      await page?.close().catch(error => { throw temporary(error) })
    }
  }
} catch (error) {
  console.error(error)
  exitCode = error?.exitCode || 1
} finally {
  await browser?.close().catch(error => {
    console.error(error)
    if (!exitCode) exitCode = 75
  })
}
process.exitCode = exitCode
