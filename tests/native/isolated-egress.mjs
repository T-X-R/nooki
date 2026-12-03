// Run after cargo build --offline --example isolated_page_smoke in src-tauri.
// Uses the production native runtime with a loopback receiver; no model or external network.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const requests = [], sockets = new Set()
let connections = 0
const server = createServer((request, response) => {
  requests.push(request.url)
  response.writeHead(200, { 'Access-Control-Allow-Origin': '*', Connection: 'close' })
  response.end('Synthetic network control')
})
server.on('connection', socket => { connections++; sockets.add(socket); socket.on('close', () => sockets.delete(socket)) })
server.listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  const child = spawn('src-tauri/target/debug/examples/isolated_page_smoke', [], {
    env: { ...process.env, TMPDIR: '/tmp', NOOKI_SMOKE_FLOW: '', NOOKI_SMOKE_EGRESS_PORT: String(server.address().port) }, stdio: 'inherit',
  })
  const [code] = await once(child, 'exit')
  assert.equal(code, 0, 'Production native runtime flow must complete')
  assert.deepEqual(requests, ['/control'], 'Only the unrestricted Host control may reach the receiver')
  assert.equal(connections, 1, 'Package preconnect/WebSocket must not reach the TCP receiver')
  console.log(JSON.stringify({ hostControl: true, packageHttpRequests: 0, packageTcpConnections: 0, attempts: ['fetch', 'image', 'websocket', 'preconnect'] }))
} finally {
  for (const socket of sockets) socket.destroy()
  await new Promise(resolve => server.close(resolve))
}
