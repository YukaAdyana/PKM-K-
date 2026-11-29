import { spawn } from 'node:child_process'
const env = { ...process.env, NODE_ENV: 'development' }
const children = [
  spawn(process.execPath, ['--import', 'tsx', '--watch', 'server/index.ts'], { env, stdio: 'inherit' }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], { env, stdio: 'inherit' }),
]
function stop() { children.forEach(child => child.kill()) }
for (const child of children) child.on('exit', code => { stop(); process.exitCode = code ?? 0 })
process.on('SIGINT', stop)
process.on('SIGTERM', stop)