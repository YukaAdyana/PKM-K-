import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

const env = { ...process.env, NODE_ENV: 'development' }
const apiPort = env.API_PORT || '8787'
const processes = []
let stopping = false

function stop(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of processes) child.kill()
  process.exitCode = code
}
function launch(args) {
  const child = spawn(process.execPath, args, { env, stdio: 'inherit' })
  processes.push(child)
  child.once('exit', code => stop(code ?? 0))
  child.once('error', error => { console.error(error.message); stop(1) })
}

process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
launch(['--import', 'tsx', '--watch', 'server/index.ts'])

const deadline = Date.now() + 15_000
while (!stopping && Date.now() < deadline) {
  const ready = await fetch('http://127.0.0.1:' + apiPort + '/api/auth/capabilities', {
    signal: AbortSignal.timeout(750),
  }).then(response => response.ok).catch(() => false)
  if (stopping) break
  if (ready) {
    launch(['node_modules/vite/bin/vite.js', ...process.argv.slice(2)])
    break
  }
  await delay(200)
}
if (!stopping && processes.length === 1) {
  console.error('API STUDYMATE belum siap pada port ' + apiPort + '.')
  stop(1)
}