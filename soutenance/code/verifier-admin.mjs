import assert from 'node:assert/strict'

const site = new URL(process.env.NEXORA_ORIGIN || 'http://localhost:3000')
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(site.hostname))
assert.equal(site.href, site.origin + '/', 'Indiquer uniquement une origine locale.')
assert.ok(['http:', 'https:'].includes(site.protocol))

async function request(path, { cookie, body } = {}) {
  return fetch(new URL(path, site), {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(body ? { Origin: site.origin, 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
    signal: AbortSignal.timeout(20_000),
  })
}

async function login(role) {
  const email = process.env['NEXORA_' + role + '_EMAIL']
  const password = process.env['NEXORA_' + role + '_PASSWORD']
  assert.ok(email && password, 'Renseigner les variables NEXORA_' + role + '_EMAIL et _PASSWORD.')
  const response = await request('/api/auth/login', { body: { email, password } })
  assert.equal(response.status, 200, 'Connexion ' + role)
  const cookie = response.headers.getSetCookie()
    .find(value => /^(?:__Host-)?nexora-session=/.test(value))?.split(';')[0]
  assert.ok(cookie, 'Cookie de session ' + role)
  return cookie
}

async function expectStatus(path, cookie, status) {
  const response = await request(path, { cookie })
  assert.equal(response.status, status, path)
  console.log(status, path)
  return response
}

await expectStatus('/api/users', undefined, 401)
const student = await login('STUDENT')
try {
  await expectStatus('/api/users', student, 403)
  await expectStatus('/api/contact/admin/tickets', student, 403)
} finally {
  await request('/api/auth/logout', { cookie: student, body: {} })
}

const admin = await login('ADMIN')
try {
  await expectStatus('/admin', admin, 200)
  const accounts = await expectStatus('/api/users?page=1&pageSize=5', admin, 200)
  assert.ok(Array.isArray((await accounts.json()).items))
  const tickets = await expectStatus('/api/contact/admin/tickets?page=1', admin, 200)
  assert.ok(Array.isArray((await tickets.json()).items))
} finally {
  await request('/api/auth/logout', { cookie: admin, body: {} })
}
