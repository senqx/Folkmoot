'use strict'
// Portable, private activity snapshots. Never load provider URLs, plugin secrets,
// Git config, scripts or filesystem paths from the exporting installation.
const fs = require('node:fs')
const crypto = require('node:crypto')
const zlib = require('node:zlib')
const storage = require('./storage.cjs')
const recovery = require('./recovery.cjs')
const { goodText, freeRole, assessDraft, buildRoster } = require('../team/setup.cjs')
const { valid, checkSwarm } = require('../team/simulator.cjs')
const { requireThat: check } = require('../server/web.cjs')
const sha = text => crypto.createHash('sha256').update(text).digest('hex')
const format = 'thingmote-activity-1'
// A promoted challenge is stored as regression-N.json. Its approval event names the
// file, so an activity file without it cannot be restored. The task workflow writes
// tests.json and regression.json, and recovery compares both with the replayed session.
const safeArtifact =
  /^(?:v[1-9]\d*\.(?:html|checks\.json)|(?:stage-|regression-|repair-v)[1-9]\d*\.json|(?:acceptance|tests|regression)\.json|README\.md)$/
function bundle(p, r) {
  check(r?.recovery, 'Only current or interrupted sessions have a recovery checkpoint.')
  // Work with a copy from disk. A live team keeps its lock and its pending questions.
  if (r.running) require('./recovery.cjs').interrupt(p, r)
  recovery.validate(p, r)
  const files = []
  for (const s of r.sessions) {
    const root = storage.safe('projects', String(p.id), 'artifacts', String(s.id))
    if (!fs.existsSync(root)) continue
    for (const name of fs.readdirSync(root).sort()) {
      if (!safeArtifact.test(name)) continue
      const file = storage.safe('projects', String(p.id), 'artifacts', String(s.id), name)
      const stat = fs.lstatSync(file)
      check(stat.isFile() && stat.nlink === 1, 'Unsafe artifact')
      files.push({ session: s.id, name, body: fs.readFileSync(file, 'utf8') })
    }
  }
  const extra = require('../workflow/workspace.cjs').open(p.id)
  const proposals = extra
    .list()
    .filter(x => x.requestId)
    .map(x => ({ name: x.name, body: extra.read(x.name) }))
  const data = { format, project: p, journal: r, files, proposals }
  return { data, digest: recovery.hash(data) }
}
function inspect(bundle) {
  const { data, digest } = bundle
  check(data?.format === format && digest === recovery.hash(data), 'Invalid or damaged activity file.')
  const { project: p, journal: r, files, proposals } = data
  const { profile, seed, context } = recovery.validate(p, r)
  check(
    !r.running && r.status === 'Interrupted' && r.events.at(-1).type === 'Interrupted',
    'Expected interrupted activity.'
  )
  check(
    goodText(p.name, 70) && goodText(p.brief, 1200) && typeof p.criteria === 'string' && p.criteria.length <= 500,
    'Invalid project brief'
  )
  const { roles, members } = profile
  check(
    new Set(members.map(m => m.pet)).size === members.length &&
      members.length <= 101 &&
      roles.length <= 101 &&
      roles.every(role => freeRole(role.name) && /^#[0-9a-f]{6}$/i.test(role.color)),
    'Invalid roles'
  )
  check(
    members.every(
      (a, i) =>
        Number.isSafeInteger(a.role) &&
        roles[a.role] &&
        Number.isSafeInteger(a.pet) &&
        a.pet >= 1 &&
        // The limit of a launched team, which is higher than that of a draft.
        goodText(a.brief, 4000) &&
        [0, 1, 2, 3].includes(a.effort) &&
        r.actors[i]?.id === i + 1 &&
        // Journals written before identities existed addressed an agent by its seat.
        (r.actors[i].pet ?? r.actors[i].id) === a.pet &&
        r.actors[i].brief === a.brief &&
        r.actors[i].role === roles[a.role].name
    ) && r.actors.length === members.length,
    'Invalid team profile'
  )
  const mesh = r.mesh,
    groupIds = new Set(mesh.groups.map(g => g.id)),
    actor = id => Number.isSafeInteger(id) && id > 0 && id <= members.length
  const grouped = mesh.groups.flatMap(g => g.members)
  check(
    Number.isSafeInteger(mesh.version) &&
      mesh.version >= 0 &&
      Number.isSafeInteger(mesh.next) &&
      typeof mesh.full === 'boolean' &&
      groupIds.size === mesh.groups.length &&
      mesh.groups.length <= 101 &&
      new Set(grouped).size === grouped.length &&
      mesh.groups.every(
        g =>
          Number.isSafeInteger(g.id) &&
          g.id > 0 &&
          g.id < mesh.next &&
          goodText(g.name, 40) &&
          g.members.every(actor) &&
          (g.members.length ? g.members.includes(g.lead) : g.lead === null)
      ) &&
      mesh.links.every(pair => pair.length === 2 && pair.every(id => groupIds.has(id))) &&
      mesh.direct.every(pair => pair.length === 2 && pair.every(actor)) &&
      recovery.same(mesh, seed.mesh),
    'Invalid team connections'
  )
  const targets = seed.assignments
  check(
    seed.assignments.length === members.length + 1 &&
      seed.assignments.every((a, i) => a.actor === i) &&
      targets.every(a => goodText(a.provider, 80) && goodText(a.model, 140)),
    'Invalid model assignments'
  )
  const names = new Set()
  for (const f of files) {
    const key = f.session + '/' + f.name
    check(
      Number.isSafeInteger(f.session) &&
        f.session > 0 &&
        f.session <= r.sessions.length &&
        typeof f.name === 'string' &&
        safeArtifact.test(f.name) &&
        typeof f.body === 'string' &&
        !names.has(key),
      'Invalid artifact'
    )
    names.add(key)
  }
  for (const e of r.events.filter(e => e.type === 'Submitted')) {
    const source = files.find(f => f.session === e.session && f.name === 'v' + e.version + '.html')
    check(source && sha(source.body) === e.digest, 'Submitted artifact missing or changed.')
  }
  for (const [i, x] of proposals.entries()) {
    const record = JSON.parse(x.body)
    check(
      x.name === 'change-request-' + (i + 1) + '.json' && actor(record.actor) && goodText(record.description, 1200),
      'Invalid change request'
    )
  }
  const suggested = {
    purpose: profile.purpose || p.brief,
    roles,
    members,
    model: profile.model,
    managerBrief: context.managerBrief,
    channel: 'chat',
    repairRole: profile.repairRole,
    version: 1,
    status: 'live'
  }
  const gate = assessDraft(suggested)
  check(!gate.reason, gate.reason)
  const state = buildRoster(suggested)
  check(valid(state.s), 'Invalid team structure')
  checkSwarm(state.s)
  state.mesh = mesh
  const preview = {
    name: p.name,
    team: profile.teamName,
    roles: roles.map((role, i) => ({ name: role.name, count: members.filter(m => m.role === i).length })),
    voters: members.length,
    groups: mesh.groups.map(g => ({ name: g.name, lead: g.lead, members: g.members })),
    models: [...new Set(targets.map(x => x.model))],
    head: r.chain.head,
    events: r.events.length
  }
  return { suggested, state, targets, preview }
}
function restoreProject(data, p) {
  const r = structuredClone(data.journal)
  const original = r.chain.head
  r.team = p.team
  r.project = p.id
  delete r.chain
  storage.ledger(p, r)
  r.restoredFrom = { head: original, project: data.project.id }
  for (const f of data.files) {
    storage.dir('projects', String(p.id), 'artifacts', String(f.session))
    fs.writeFileSync(storage.safe('projects', String(p.id), 'artifacts', String(f.session), f.name), f.body, {
      flag: 'wx',
      mode: 0o600
    })
  }
  // The approved acceptance tests of the project, so its next session does not draft them again.
  const tests = r.recovery?.context?.tests
  if (tests) storage.atomic(storage.safe('projects', String(p.id), 'tests.json'), tests)
  const store = require('../workflow/workspace.cjs').open(p.id)
  for (const event of r.events)
    store.publish({ ...event, fileTitle: event.fileTitle || r.tickets.find(t => t.id === event.ticket)?.title })
  for (const row of data.proposals) {
    const x = JSON.parse(row.body)
    store.propose(x.actor, x.target, x.description)
  }
  recovery.seal(r)
  storage.atomic(storage.journal(p.id), r)
  require('./audit.cjs').audit(p.id)
  saveStep(p, r)
  return r
}
// A checkpoint is an independent, portable activity file. The synthetic
// interruption belongs only to the copy. It never changes the live history.
function savedSteps(id) {
  const dir = storage.safe('projects', String(id), 'checkpoints')
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter(name => /^[1-9]\d*\.json\.gz$/.test(name))
    .map(name => Number(name.slice(0, -8)))
    .filter(Number.isSafeInteger)
    .sort((a, b) => b - a)
}
function stepFile(id, event) {
  check(Number.isSafeInteger(event) && event > 0, 'Invalid checkpoint event.')
  return storage.safe('projects', String(id), 'checkpoints', event + '.json.gz')
}
function saveStep(p, r) {
  const e = r.events.at(-1)
  if (!r.recovery || !e || ['Stopped', 'Blocked', 'Ready for inspection'].includes(e.type)) return
  if (
    e.type !== 'Connecting' &&
    !(e.type === 'Read-back result' && e.status === 'unconfirmed') &&
    !storage.milestone(e) &&
    !require('./activity.cjs').chainHead([e], false).checkpoints.length
  )
    return
  const snapshot = bundle(p, structuredClone(r))
  storage.dir('projects', String(p.id), 'checkpoints')
  storage.atomicBytes(stepFile(p.id, e.id), zlib.gzipSync(JSON.stringify(snapshot), { level: 1 }))
}
function loadStep(p, event) {
  const bytes = fs.readFileSync(stepFile(p.id, event))
  const snapshot = JSON.parse(zlib.gunzipSync(bytes))
  const { data, digest } = snapshot
  check(data?.format === format && recovery.hash(data) === digest, 'Damaged checkpoint.')
  const r = data.journal
  check(
    data.project.id === p.id &&
      (r.events.at(-2)?.id === event || r.events.length === event) &&
      r.events.at(-1)?.type === 'Interrupted',
    'Wrong activity checkpoint.'
  )
  recovery.validate(p, r)
  return snapshot
}
function lastStep(p) {
  for (const event of savedSteps(p.id)) {
    try {
      return loadStep(p, event)
    } catch (error) {
      if (error.code && !['Z_DATA_ERROR', 'Z_BUF_ERROR', 'RECOVERY_MISMATCH'].includes(error.code)) throw error
      console.warn('Skipping damaged activity for project %d at event %d.', p.id, event)
    }
  }
  throw Error('No verified activity checkpoint is available.')
}
// A rollback replaces these parts of a project.
const replaced = ['artifacts', 'workspace', 'tests.json']
const pendingFile = id => storage.safe('projects', String(id), 'rollback.json')
const fileDigest = file => (fs.existsSync(file) ? sha(fs.readFileSync(file)) : null)
// Put back everything an unfinished rollback moved aside. A part that never moved stays as it is.
function putBack(id, { stage, had }) {
  const here = (...parts) => storage.safe('projects', id, ...parts)
  if (!fs.existsSync(here(stage))) return
  for (const name of replaced) {
    if (fs.existsSync(here(stage, name))) {
      fs.rmSync(here(name), { recursive: true, force: true })
      storage.renameLocal(here(stage, name), here(name))
    } else if (!had.includes(name)) fs.rmSync(here(name), { recursive: true, force: true })
  }
  for (const folder of ['checkpoints', 'history'])
    if (fs.existsSync(here(stage, folder)))
      for (const name of fs.readdirSync(here(stage, folder)))
        if (!fs.existsSync(here(folder, name))) storage.renameLocal(here(stage, folder, name), here(folder, name))
  if (fs.existsSync(here(stage, 'journal.json')) && !fs.existsSync(here('journal.json')))
    storage.renameLocal(here(stage, 'journal.json'), here('journal.json'))
  fs.rmSync(here(stage), { recursive: true, force: true })
}
// Finish or undo a rollback that the service did not complete, after a crash for example.
// The journal is written last, so an unchanged or missing journal means the rollback did not happen.
function settle(p) {
  const file = pendingFile(p.id)
  if (!fs.existsSync(file)) return false
  let pending = null
  try {
    pending = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {}
  const usable =
    /^\.discarded-[\w-]+$/.test(pending?.stage) &&
    Array.isArray(pending.had) &&
    pending.had.every(name => replaced.includes(name))
  if (usable) {
    const live = fileDigest(storage.journal(p.id))
    if (live === null || live === pending.before) {
      putBack(String(p.id), pending)
      console.warn('Project %d had an unfinished rollback. Its files were put back.', p.id)
    } else if (!pending.keep)
      fs.rmSync(storage.safe('projects', String(p.id), pending.stage), { recursive: true, force: true })
  }
  fs.rmSync(file, { force: true })
  return true
}
// Make a saved step the head of its project. The journal, files and published workspace
// return to that step. Later steps, their files and their checkpoints are discarded, or
// kept in a hidden folder of the project when `keep` is set.
function rewind(p, event, { note, keep = false } = {}) {
  settle(p)
  const { data } = loadStep(p, event)
  const r = structuredClone(data.journal)
  const id = String(p.id)
  const stage = '.discarded-' + crypto.randomUUID()
  const move = (...parts) => {
    const from = storage.safe('projects', id, ...parts)
    if (!fs.existsSync(from)) return
    storage.dir('projects', id, stage, ...parts.slice(0, -1))
    storage.renameLocal(from, storage.safe('projects', id, stage, ...parts))
  }
  // Recorded first, so a failure or a crash at any later point can be undone.
  const pending = {
    stage,
    keep,
    had: replaced.filter(name => fs.existsSync(storage.safe('projects', id, name))),
    before: fileDigest(storage.journal(p.id))
  }
  storage.atomic(pendingFile(id), pending)
  try {
    for (const name of replaced) move(name)
    for (const f of data.files) {
      storage.dir('projects', id, 'artifacts', String(f.session))
      fs.writeFileSync(storage.safe('projects', id, 'artifacts', String(f.session), f.name), f.body, {
        flag: 'wx',
        mode: 0o600
      })
    }
    const tests = r.recovery?.context?.tests
    if (tests) storage.atomic(storage.safe('projects', id, 'tests.json'), tests)
    const store = require('../workflow/workspace.cjs').open(p.id)
    for (const e of r.events)
      store.publish({ ...e, fileTitle: e.fileTitle || r.tickets.find(t => t.id === e.ticket)?.title })
    for (const row of data.proposals) {
      const x = JSON.parse(row.body)
      store.propose(x.actor, x.target, x.description)
    }
    r.events.at(-1).text = note || 'Rolled back to step ' + event + '. Resume activity to continue from it.'
    delete r.chain
    storage.ledger(p, r)
    recovery.seal(r)
    for (const step of savedSteps(p.id)) if (step > event) move('checkpoints', step + '.json.gz')
    // A finished later session must not be mistaken for the newest state after a restart.
    for (const key of storage.history(p.id))
      if (key.startsWith('session-') && Number(key.slice(8)) >= r.sessions.length) move('history', key + '.json.gz')
    if (keep) move('journal.json')
    storage.atomic(storage.journal(p.id), r)
  } catch (error) {
    // If this fails too, the record stays and the next start puts the files back.
    putBack(id, pending)
    fs.rmSync(pendingFile(id), { force: true })
    throw error
  }
  fs.rmSync(pendingFile(id), { force: true })
  if (!keep) fs.rmSync(storage.safe('projects', id, stage), { recursive: true, force: true })
  return r
}
// True when the saved step can be read and belongs to this project.
function intact(p, event) {
  try {
    loadStep(p, event)
    return true
  } catch (error) {
    if (error.code && !['Z_DATA_ERROR', 'Z_BUF_ERROR', 'RECOVERY_MISMATCH'].includes(error.code)) throw error
    return false
  }
}
module.exports = {
  bundle,
  inspect,
  restoreProject,
  savedSteps,
  saveStep,
  loadStep,
  lastStep,
  rewind,
  settle,
  intact,
  safeArtifact
}
