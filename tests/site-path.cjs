const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')

const code = ts.transpileModule(fs.readFileSync('lib/site-path.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText

function paths(origin, prefix) {
  const exports = {}
  const env = { NEXT_PUBLIC_YATA_BASE_PATH: prefix }
  vm.runInNewContext(code, { exports, process: { env }, window: { location: { origin } } })
  return exports
}

test('public assets, home and account links work both mounted and standalone', () => {
  const local = 'http://localhost:3000'
  for (const prefix of ['', '/yata']) {
    const { sitePath, emailReturn } = paths(local, prefix)
    assert.equal(sitePath('/'), prefix || '/')
    for (const file of ['/yata.svg', '/bank/edition/1.jpg', '/login?next=%2Fbookings', '/license#road']) {
      assert.equal(sitePath(file), prefix + file)
    }
    assert.equal(emailReturn('/reset-password'), local + prefix + '/reset-password')
  }
})

test('public email links keep the existing Supabase return endpoints', () => {
  const original = 'https://yata-mvp-gules.vercel.app'
  for (const origin of ['https://www.weedgroupkr.com', 'https://www.weedkompass.kr', original]) {
    const { emailReturn } = paths(origin, '/yata')
    assert.equal(emailReturn('/auth/callback'), original + '/auth/callback')
    assert.equal(emailReturn('/reset-password'), original + '/reset-password')
  }
})
