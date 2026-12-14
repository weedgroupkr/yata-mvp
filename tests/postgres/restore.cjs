const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

const readSql = file => readFileSync(join(__dirname, file), 'utf8')

// Compare every row of every application table, without including row contents in CI logs.
// psql executes the generated statements, one per table, within this same connection.
const signatures = String.raw`
  select format($query$
    select %L, count(*), encode(sha256(convert_to(
      coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)), '[]'::jsonb)::text, 'UTF8')), 'hex')
    from %I.%I r
  $query$, schemaname || '.' || tablename, schemaname, tablename)
  from pg_tables where schemaname in ('auth', 'public', 'yata_private')
  order by schemaname, tablename
  \gexec
`

function verifyRecovery({ sourceSql, restoredSql, run, dumpArgs, restoreArgs, archive }) {
  sourceSql("begin; set local yata.fixture = 'isolated';\n" + readSql('recovery-seed.sql') + '\ncommit;')
  const expected = sourceSql(signatures)
  for (const table of ['public.lesson_logs', 'public.skill_progress', 'yata_private.academy_members', 'yata_private.academy_vehicles', 'yata_private.academy_dispatch']) {
    assert.ok(expected.split('\n').some(line => line.startsWith(table + '|1|')), 'Missing synthetic row in ' + table)
  }

  // Two dispatch candidates and one completed lesson own snapshots.
  assert.ok(expected.split('\n').some(line => line.startsWith('yata_private.booking_academies|3|')))
  run('pg_dump', [...dumpArgs, '--format=custom', '--file', archive])
  const restore = () => run('pg_restore', [...restoreArgs, '--single-transaction', '--exit-on-error', archive])
  // Database archives include object grants, but cluster roles must already exist.
  assert.throws(restore, error => /role "(?:anon|authenticated|service_role)" does not exist/.test(error.stderr))
  assert.equal(restoredSql("select to_regnamespace('auth') is null and to_regnamespace('yata_private') is null and to_regclass('public.bookings') is null"), 't')

  restoredSql('create role anon nologin; create role authenticated nologin; create role service_role nologin;')
  restore()
  assert.equal(restoredSql(signatures), expected, 'Restored table names, row counts and SHA-256 digests must match')
  restoredSql("begin; set local yata.fixture = 'isolated';\n" + readSql('recovery-access.sql') + '\nrollback;')
  return expected.split('\n').length
}

module.exports = { verifyRecovery }
