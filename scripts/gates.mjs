#!/usr/bin/env node
// Comando único de gates (ver AGENTS.md e README → Gates). Roda todas as
// verificações, nunca para na primeira falha, e imprime uma linha por
// violação no formato "G<n> <arquivo>" (dependência sem uso também traz o
// nome da dependência). Sai com código 1 se qualquer regra falhar.
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync, existsSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const violations = [] // { rule: 'G1', file: 'api/src/...', extra?: 'nome-da-dep' }

function addViolation(rule, file, extra) {
  violations.push({ rule, file, extra })
}

function run(cmd, args, cwd) {
  return spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 1024 * 1024 * 64 })
}

function relFromRoot(p) {
  return path.relative(ROOT, p).split(path.sep).join('/')
}

function walk(dir, exts, out = []) {
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist') continue
    const full = path.join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) walk(full, exts, out)
    else if (exts.some((e) => entry.endsWith(e))) out.push(full)
  }
  return out
}

// ---------- G1: tipos (tsc) ----------
function gateTypes(pkg) {
  const r = run('npx', ['tsc', '--noEmit', '-p', 'tsconfig.json'], path.join(ROOT, pkg))
  const out = r.stdout + r.stderr
  const seen = new Set()
  for (const line of out.split('\n')) {
    const m = line.match(/^([^(]+)\(\d+,\d+\): error/)
    if (m) {
      const file = `${pkg}/${m[1].trim()}`
      if (!seen.has(file)) {
        seen.add(file)
        addViolation('G1', file)
      }
    }
  }
}

// ---------- G2: lint (eslint) ----------
function gateLint(pkg) {
  const r = run('npx', ['eslint', '.', '--format', 'json'], path.join(ROOT, pkg))
  try {
    const results = JSON.parse(r.stdout || '[]')
    for (const file of results) {
      if (file.messages && file.messages.length > 0) {
        addViolation('G2', `${pkg}/${relFromRoot(file.filePath).replace(new RegExp(`^${pkg}/`), '')}`)
      }
    }
  } catch {
    // eslint não rodou (erro de configuração) — reporta como falha de G2 no próprio pacote
    if (r.status !== 0) addViolation('G2', `${pkg}/ (eslint não rodou: ${(r.stderr || r.stdout).slice(0, 200)})`)
  }
}

// ---------- G3: testes unitários da API ----------
function gateUnitTests() {
  const outputFile = path.join(ROOT, 'api', '.gates-vitest-output.json')
  if (existsSync(outputFile)) rmSync(outputFile)
  run('npx', ['vitest', 'run', '--reporter=json', `--outputFile=${outputFile}`], path.join(ROOT, 'api'))
  if (!existsSync(outputFile)) {
    addViolation('G3', 'api/src/ (testes unitários não rodaram)')
    return
  }
  try {
    const j = JSON.parse(readFileSync(outputFile, 'utf8'))
    for (const t of j.testResults || []) {
      if (t.status !== 'passed') {
        addViolation('G3', relFromRoot(t.name))
      }
    }
  } finally {
    rmSync(outputFile, { force: true })
  }
}

// ---------- G4, G6, G7, G9 (api) e G8, G9 (web) via dependency-cruiser ----------
const RULE_BY_DEPCRUISE_NAME = {
  'g4-http-sem-prisma': 'G4',
  'g6-services-sem-express-http': 'G6',
  'g7-openai-so-em-integrations': 'G7',
  'g9-sem-import-circular': 'G9',
  'g8-web-sem-importar-api': 'G8',
}

function gateDependencyGraph(pkg) {
  const r = run('npx', ['depcruise', '--config', '.dependency-cruiser.cjs', '--output-type', 'json', 'src'], path.join(ROOT, pkg))
  let json
  try {
    json = JSON.parse(r.stdout)
  } catch {
    addViolation('G9', `${pkg}/ (dependency-cruiser não rodou: ${(r.stderr || '').slice(0, 300)})`)
    return
  }
  for (const v of json.summary?.violations || []) {
    const rule = RULE_BY_DEPCRUISE_NAME[v.rule?.name]
    if (rule) addViolation(rule, `${pkg}/${v.from}`)
  }
}

// ---------- G5: process.env / import.meta.env só em config/ ----------
function gateEnvScope() {
  for (const file of walk(path.join(ROOT, 'api/src'), ['.ts'])) {
    const rel = relFromRoot(file)
    if (rel.startsWith('api/src/config/')) continue
    const text = readFileSync(file, 'utf8')
    if (/\bprocess\.env\b/.test(text)) addViolation('G5', rel)
  }
  for (const file of walk(path.join(ROOT, 'web/src'), ['.ts', '.tsx'])) {
    const rel = relFromRoot(file)
    if (rel.startsWith('web/src/config/')) continue
    const text = readFileSync(file, 'utf8')
    if (/import\.meta\.env/.test(text)) addViolation('G5', rel)
  }
}

// ---------- G10: arquivo/export/dependência sem uso (knip) ----------
function gateDeadCode(pkg) {
  const r = run('npx', ['knip', '--reporter', 'json'], path.join(ROOT, pkg))
  let json
  try {
    json = JSON.parse(r.stdout)
  } catch {
    addViolation('G10', `${pkg}/ (knip não rodou: ${(r.stderr || '').slice(0, 300)})`)
    return
  }
  for (const file of json.files || []) {
    addViolation('G10', `${pkg}/${file}`)
  }
  for (const issue of json.issues || []) {
    const base = issue.file ? `${pkg}/${issue.file}` : `${pkg}/`
    for (const exp of issue.exports || []) addViolation('G10', `${base} (export ${exp.name})`)
    for (const t of issue.types || []) addViolation('G10', `${base} (type ${t.name})`)
    for (const dup of issue.duplicates || []) addViolation('G10', `${base} (duplicado ${JSON.stringify(dup)})`)
    for (const dep of issue.dependencies || []) addViolation('G10', `${pkg}/package.json`, dep.name)
    for (const dep of issue.devDependencies || []) addViolation('G10', `${pkg}/package.json`, dep.name)
    for (const dep of issue.unlisted || []) addViolation('G10', `${pkg}/package.json`, dep.name)
    for (const dep of issue.binaries || []) addViolation('G10', `${pkg}/package.json`, dep.name)
    for (const dep of issue.unresolved || []) addViolation('G10', base, dep.name)
  }
}

// ---------- G11 (própria): endereço host:porta fixo fora de config/ ----------
function gateHardcodedAddress() {
  for (const [pkg, exts] of [
    ['api', ['.ts']],
    ['web', ['.ts', '.tsx']],
  ]) {
    for (const file of walk(path.join(ROOT, pkg, 'src'), exts)) {
      const rel = relFromRoot(file)
      if (rel.includes('/config/')) continue
      const text = readFileSync(file, 'utf8')
      if (/localhost:[0-9]/.test(text) || /\b127\.0\.0\.1:[0-9]/.test(text)) addViolation('G11', rel)
    }
  }
}

// ---------- G12 (própria): Error genérico em api/src/integrations/ ----------
function gateGenericErrorInIntegrations() {
  for (const file of walk(path.join(ROOT, 'api/src/integrations'), ['.ts'])) {
    const rel = relFromRoot(file)
    const text = readFileSync(file, 'utf8')
    if (/throw\s+new\s+Error\(/.test(text)) addViolation('G12', rel)
  }
}

// ---------- rodar tudo, sem parar na primeira falha ----------
gateTypes('api')
gateTypes('web')
gateLint('api')
gateLint('web')
gateUnitTests()
gateDependencyGraph('api')
gateDependencyGraph('web')
gateEnvScope()
gateDeadCode('api')
gateDeadCode('web')
gateHardcodedAddress()
gateGenericErrorInIntegrations()

if (violations.length === 0) {
  console.log('gates: tudo passou.')
  process.exit(0)
}

for (const v of violations) {
  console.log(v.extra ? `${v.rule} ${v.file} ${v.extra}` : `${v.rule} ${v.file}`)
}
console.log(`\ngates: ${violations.length} violação(ões).`)
process.exit(1)
