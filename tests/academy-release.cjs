const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { createHash } = require('node:crypto')
const { editorTarget, readVerifiedRelease, sourceText } = require('../lib/academy-release.ts')

test('admin handoff refuses invalid and unrelated Supabase destinations', async () => {
  const unrelated = 'a'.repeat(20)
  for (const value of [undefined,'','https://example.supabase.co','https://'+unrelated+'.supabase.co',
    'http://'+unrelated+'.supabase.co','https://'+unrelated+'.supabase.co/other',
    'https://'+unrelated+'.supabase.co?override=1','https://'+unrelated+'.supabase.co.example.org']) {
    assert.equal(await editorTarget(value),null)
  }
})

test('admin handoff accepts only the exact tested transaction and makes no authenticated calls', async t => {
  // Older Windows checkouts may still have CRLF before the new attributes apply.
  // Only reconstruct the Git fixture here. The downloaded file must match exactly.
  const input = readFileSync(join(__dirname, '../supabase/releases/academy_dispatch.sql'),'utf8').replace(/\r\n/g, '\n')
  const pin = createHash('sha256').update(input).digest('hex')
  assert.ok(readFileSync(join(__dirname,'../lib/academy-release.ts'),'utf8').includes(pin))
  assert.match(sourceText,/^https:\/\/raw\.githubusercontent\.com\/weedgroupkr\/yata-mvp\/[a-f0-9]{40}\/supabase\/releases\/academy_dispatch\.sql$/)
  const signal = new AbortController().signal
  let contents = input
  t.mock.method(global,'fetch', async (url,options)=>{
    assert.equal(url,sourceText)
    assert.deepEqual(options,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
    return new Response(contents,{status:contents ? 200 : 404})
  })
  assert.equal(await readVerifiedRelease(signal),input)
  contents = input.replace(/\n/g, '\r\n')
  await assert.rejects(readVerifiedRelease(signal), /RELEASE_MISMATCH/)
  contents = input.slice(0,-1)
  await assert.rejects(readVerifiedRelease(signal), /RELEASE_MISMATCH/)
  contents = ''
  await assert.rejects(readVerifiedRelease(signal), /RELEASE_UNAVAILABLE/)
})
