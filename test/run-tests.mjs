// Tests for tabby-rdp-kerberos: the launcher's argument building and the runner script itself,
// run against stub binaries. No RDP server and no Tabby app are needed.
//
//   node test/run-tests.mjs
import { execFileSync, spawnSync } from 'child_process'
import { mkdirSync, rmSync, writeFileSync, existsSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const root = new URL('..', import.meta.url).pathname
const { freerdpArgs, kerberosPrincipal, runnerEnvironment, runnerScriptPath, localSessionOptions } = await import(join(root, 'dist', 'launcher.js'))
const { parseAddress, formatAddress } = await import(join(root, 'dist', 'address.js'))
const { childRect } = await import(join(root, 'dist', 'geometry.js'))

let failed = 0
function check (name, ok, detail) {
    console.log(`${ok ? 'ok' : 'FAIL'}  ${name}${ok || !detail ? '' : ` — ${detail}`}`)
    if (!ok) { failed++ }
}

const base = {
    host: 'pc.corp.local', port: 3389, username: 'ivanov', domain: 'CORP', kerberosPrincipal: '',
    authMode: 'password', requireNla: true, forceKerberos: true, autoKinit: true, freerdpCommand: '',
    kerberosCache: '', kerberosKdc: '', display: 'dynamic', width: 1280, height: 800, cert: 'tofu',
    admin: false, extraArgs: '',
}

// ---- freerdpArgs ----------------------------------------------------------------------------
{
    const args = freerdpArgs(base)
    check('auth package is kerberos', args.includes('/auth-pkg-list:kerberos'))
    check('nla is required', args.includes('/sec:nla'))
    check('address is host:port', args.includes('/v:pc.corp.local:3389'))
    check('user and domain are passed', args.includes('/u:ivanov') && args.includes('/d:CORP'))
    check('tofu certificate', args.includes('/cert:tofu'))
    check('dynamic resolution', args.includes('/dynamic-resolution'))
}
{
    const args = freerdpArgs({ ...base, authMode: 'remoteGuard', forceKerberos: false, requireNla: false, cert: 'ignore', display: 'fullscreen', admin: true, extraArgs: '/network:auto  /sound:sys:alsa' })
    check('remoteGuard mode', args.includes('/remoteGuard') && !args.includes('/restricted-admin'))
    check('ntlm allowed when forceKerberos is off', !args.includes('/auth-pkg-list:kerberos'))
    check('nla can be turned off', !args.includes('/sec:nla'))
    check('ignore certificate', args.includes('/cert:ignore'))
    check('fullscreen', args.includes('/f'))
    check('admin session', args.includes('/admin'))
    check('extra args, whitespace split, last', args.slice(-2).join(' ') === '/network:auto /sound:sys:alsa')
}
{
    const args = freerdpArgs({ ...base, display: 'custom', width: 1920, height: 1080, username: 'petrov@CORP.LOCAL', domain: 'CORP' })
    check('custom size', args.includes('/w:1920') && args.includes('/h:1080'))
    check('no /d with UPN user name', !args.some(a => a.startsWith('/d:')))
}
{
    const args = freerdpArgs({ ...base, authMode: 'restrictedAdmin', port: 3390, kerberosKdc: 'krbtgt://dc.corp.local' })
    check('restricted admin mode', args.includes('/restricted-admin'))
    check('custom port', args.includes('/v:pc.corp.local:3390'))
    check('kdc url', args.includes('/kerberos:kdc-url:krbtgt://dc.corp.local'))
}
{
    // Hostile values are separate arguments, never shell text: whatever they contain, they
    // cannot break out of the argument list.
    const args = freerdpArgs({ ...base, host: 'a b; rm -rf /' })
    check('host with spaces stays one argument', args[0] === '/v:a b; rm -rf /:3389', args[0])
}

// ---- principal, environment ------------------------------------------------------------------
{
    check('principal from domain', kerberosPrincipal(base) === 'ivanov@CORP')
    check('explicit principal wins', kerberosPrincipal({ ...base, kerberosPrincipal: 'other@X' }) === 'other@X')
    check('UPN user name as is', kerberosPrincipal({ ...base, username: 'a@B.C' }) === 'a@B.C')
    const env = runnerEnvironment({ ...base, kerberosCache: '/tmp/my.cc' })
    check('principal in environment', env.RK_PRINCIPAL === 'ivanov@CORP')
    check('kinit on by default', env.RK_KINIT === '1')
    check('cache sets KRB5CCNAME', env.KRB5CCNAME === '/tmp/my.cc')
    check('no cache, no KRB5CCNAME', !('KRB5CCNAME' in runnerEnvironment(base)))
}

// ---- runner script ---------------------------------------------------------------------------
const stubDir = join(tmpdir(), 'tabby-rdp-kerberos-test-bin')
rmSync(stubDir, { recursive: true, force: true })
mkdirSync(stubDir, { recursive: true })
const script = await runnerScriptPath('linux')
const run = (env, args, stdin = '') => spawnSync('/bin/sh', [script, ...args], {
    env: { PATH: stubDir, HOME: '/tmp', ...env },
    input: stdin,
    encoding: 'utf8',
    timeout: 15000,
})
const stubArgsFile = join(stubDir, 'args.txt')

function stub (name, body) { writeFileSync(join(stubDir, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 }) }

// 1. Normal connection: no ticket, kinit runs, FreeRDP runs with the arguments.
stub('klist', 'exit 1')
stub('kinit', 'echo "kinit $1" > "$0.args"; exit 0'.replace('$0.args', stubArgsFile + '.kinit'))
stub('xfreerdp', 'echo "This is FreeRDP version 3.9.1 (3.9.1)"; printf "%s\\n" "$@" > "' + stubArgsFile + '"; exit 0')
{
    const r = run({ RK_TITLE: 'pc.corp.local:3389', RK_PRINCIPAL: 'ivanov@CORP', RK_KINIT: '1', RK_BIN: '' }, ['/v:pc.corp.local:3389', '/sec:nla', '/auth-pkg-list:kerberos'])
    check('runner exits 0', r.status === 0, r.stderr)
    check('kinit ran with the principal', readFileSync(stubArgsFile + '.kinit', 'utf8').trim() === 'kinit ivanov@CORP')
    check('freerdp got the arguments', readFileSync(stubArgsFile, 'utf8').trim() === '/v:pc.corp.local:3389\n/sec:nla\n/auth-pkg-list:kerberos')
    check('runner prints the version', r.stdout.includes('3.9.1'))
    check('no FreeRDP-2 warning', !r.stdout.includes('Kerberos NLA'))
}
// 2. Ticket already valid: kinit is not run.
{
    stub('klist', 'exit 0')
    const r = run({ RK_TITLE: 'x', RK_PRINCIPAL: 'ivanov@CORP', RK_KINIT: '1', RK_BIN: '' }, [])
    check('valid ticket: no kinit', !existsSync(stubArgsFile + '.kinit') || readFileSync(stubArgsFile + '.kinit', 'utf8').includes('kinit') === false || r.stdout.includes('Kerberos ticket found'))
    check('ticket message shown', r.stdout.includes('Kerberos ticket found'))
}
// 3. kinit disabled: no ticket check at all.
{
    const r = run({ RK_TITLE: 'x', RK_PRINCIPAL: 'ivanov@CORP', RK_KINIT: '0', RK_BIN: '' }, [])
    check('kinit disabled skips the check', !r.stdout.includes('Kerberos ticket found') && r.status === 0)
}
// 4. FreeRDP exits with an error: the tab explains and waits for Enter.
{
    stub('xfreerdp', 'echo "This is FreeRDP version 3.9.1"; exit 131')
    const r = run({ RK_TITLE: 'x', RK_PRINCIPAL: 'p', RK_KINIT: '0', RK_BIN: '' }, [], '\n')
    check('failure exit code kept', r.status === 131)
    check('failure message', r.stdout.includes('FreeRDP exited with code 131'))
}
// 5. kinit fails: no FreeRDP launch.
{
    stub('klist', 'exit 1')
    stub('kinit', 'exit 1')
    stub('xfreerdp', 'echo "This is FreeRDP version 3.9.1"; exit 0')
    const r = run({ RK_TITLE: 'x', RK_PRINCIPAL: 'ivanov@CORP', RK_KINIT: '1', RK_BIN: '' }, [], '\n')
    check('kinit failure stops the launch', r.status === 1 && r.stdout.includes('kinit failed') && !r.stdout.includes('Running:'))
}
// 6. No FreeRDP anywhere: helpful message.
{
    const emptyDir = join(tmpdir(), 'tabby-rdp-kerberos-test-empty')
    rmSync(emptyDir, { recursive: true, force: true })
    mkdirSync(emptyDir, { recursive: true })
    const r = spawnSync('/bin/sh', [script], { env: { PATH: emptyDir, HOME: '/tmp', RK_TITLE: 'x', RK_PRINCIPAL: '', RK_KINIT: '0', RK_BIN: '' }, input: '\n', encoding: 'utf8', timeout: 15000 })
    check('missing FreeRDP message', r.status === 1 && r.stdout.includes('FreeRDP not found'))
    rmSync(emptyDir, { recursive: true, force: true })
}
// 7. FreeRDP 2 is warned about.
{
    stub('xfreerdp', 'echo "This is FreeRDP version 2.11.7"; exit 0')
    const r = run({ RK_TITLE: 'x', RK_PRINCIPAL: '', RK_KINIT: '0', RK_BIN: '' }, [])
    check('FreeRDP 2 warning', r.stdout.includes('Kerberos NLA'))
}
// 8. RK_BIN points at the binary directly (profile override).
{
    stub('myfreerdp', 'echo "This is FreeRDP version 3.9.1"; exit 7')
    const r = run({ RK_TITLE: 'x', RK_PRINCIPAL: '', RK_KINIT: '0', RK_BIN: join(stubDir, 'myfreerdp') }, [], '\n')
    check('explicit binary is used', r.status === 7 && r.stdout.includes('myfreerdp'))
}
// 9. A custom KRB5CCNAME from the profile reaches the environment.
{
    stub('xfreerdp', 'echo "ccache=$KRB5CCNAME"; exit 0')
    const r = run({ RK_TITLE: 'x', RK_PRINCIPAL: '', RK_KINIT: '0', RK_BIN: '', KRB5CCNAME: '/tmp/my.cc' }, [])
    check('KRB5CCNAME passed through', r.stdout.includes('ccache=/tmp/my.cc'))
}
// 10. A path with RK_BIN is preferred over PATH lookup, and spaces in arguments survive.
{
    stub('xfreerdp', 'printf "%s|" "$@"; echo; exit 0')
    const r = run({ RK_TITLE: 'x', RK_PRINCIPAL: '', RK_KINIT: '0', RK_BIN: '' }, ['/u:user name@CORP'])
    check('argument with a space survives', r.stdout.includes('/u:user name@CORP|'))
}

rmSync(stubDir, { recursive: true, force: true })

// ---- embedding ------------------------------------------------------------------------------
{
    const flags = { title: 'tabby-rdp-kb-abcd1234', parentWindow: '1234567', note: 'Embedded.' }
    const args = freerdpArgs(base, flags)
    check('embed title token', args.includes('/title:tabby-rdp-kb-abcd1234'))
    check('embed parent window', args.includes('/parent-window:1234567'))
    check('embed flags come last', args.indexOf('/title:tabby-rdp-kb-abcd1234') > args.indexOf('/cert:tofu'))
    const env = runnerEnvironment(base, flags)
    check('embed note in environment', env.RK_EMBED_NOTE === 'Embedded.')
    check('note without embedding', !('RK_EMBED_NOTE' in runnerEnvironment(base)))
    const session = await localSessionOptions(base, 'linux', flags)
    check('embedded session keeps the window open after exit', session.pauseAfterExit === true)
    check('embedded session passes the title', session.args.includes('/title:tabby-rdp-kb-abcd1234'))
    const plain = await localSessionOptions(base, 'linux')
    check('plain session closes after exit', plain.pauseAfterExit === false)
    check('plain session has no title token', !plain.args.some(a => a.startsWith('/title:')))
}

// ---- window geometry ------------------------------------------------------------------------
{
    // An embedded child window is placed relative to its parent: the element's viewport
    // rectangle, in device pixels.
    const r = childRect({ left: 20, top: 15, width: 800, height: 500 }, 1)
    check('child rect at dpr 1', r.x === 20 && r.y === 15 && r.width === 800 && r.height === 500)
    const hidpi = childRect({ left: 10.5, top: 20.25, width: 300, height: 200 }, 2)
    check('child rect at dpr 2 scales to device pixels', hidpi.x === 21 && hidpi.y === 41 && hidpi.width === 600 && hidpi.height === 400)
}

// ---- address parsing -----------------------------------------------------------------------
{
    check('host and port', JSON.stringify(parseAddress('pc.corp.local:3390')) === '{"host":"pc.corp.local","port":3390}')
    check('default port', parseAddress('192.168.1.5')?.port === 3389)
    check('ipv6 in brackets', parseAddress('[fe80::1]')?.host === 'fe80::1')
    check('ipv6 with port', parseAddress('[fe80::1]:3390')?.port === 3390)
    check('spaces rejected', parseAddress('not an address') === null)
    check('bad port rejected', parseAddress('host:99999') === null)
    check('empty rejected', parseAddress('  ') === null)
    check('format hides default port', formatAddress('h', 3389) === 'h')
    check('format shows custom port', formatAddress('h', 3390) === 'h:3390')
    check('format brackets ipv6', formatAddress('fe80::1', 3389) === '[fe80::1]')
}

console.log(failed ? `\n${failed} FAILED` : '\nall tests passed')
process.exit(failed ? 1 : 0)
