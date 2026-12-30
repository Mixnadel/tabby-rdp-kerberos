import { ConnectableProfile } from 'tabby-core'

export const RDP_KERBEROS_PROFILE_TYPE = 'rdp-kerberos'

/**
 * How the RDP connection authenticates.
 *
 * - `password` — Kerberos NLA (CredSSP with the Kerberos package): FreeRDP asks for the
 *   account password in the terminal when connecting; the Kerberos ticket is used for the
 *   SPNEGO authentication, the password completes the sign-in on the server.
 * - `remoteGuard` — Remote Credential Guard: signs in with the existing Kerberos ticket only,
 *   no password is typed or sent. Requires the server side to allow RCG.
 * - `restrictedAdmin` — Restricted Admin mode: the account's machine identity from the ticket
 *   is used; no password is sent. For accounts with local admin rights on the target host.
 */
export type RdpKerberosAuthMode = 'password' | 'remoteGuard' | 'restrictedAdmin'

export type RdpKerberosDisplay = 'dynamic' | 'scale' | 'fullscreen' | 'custom'

export type RdpKerberosCert = 'tofu' | 'ignore'

export interface RdpKerberosOptions {
    /** RDP server host name or address, as this computer sees it. */
    host: string
    port: number
    /** Optional user name; `user`, `DOMAIN\\user` or `user@domain`. FreeRDP asks for it if left out. */
    username: string
    /** Optional domain (NetBIOS or UPN style realm). */
    domain: string
    /** Kerberos principal for `kinit`, e.g. `user@REALM.LOCAL`. Default: derived from user name and domain. */
    kerberosPrincipal: string
    authMode: RdpKerberosAuthMode
    /** Require Network Level Authentication (`/sec:nla`), where Kerberos happens. Default on. */
    requireNla: boolean
    /** Only offer Kerberos to SPNEGO (`/auth-pkg-list:kerberos`) so NTLM can never be used. Default on. */
    forceKerberos: boolean
    /** Run `kinit` in the terminal when there is no valid Kerberos ticket. Default on. */
    autoKinit: boolean
    /** FreeRDP 3 binary; empty auto-detects (`xfreerdp3`, `xfreerdp`, `wfreerdp3.exe`…). */
    freerdpCommand: string
    /** Embed the RDP window inside the Tabby window (experimental: Linux, X11/XWayland, xdotool). */
    embedWindow: boolean
    /** Kerberos credential cache to use; empty uses the system default. Sets `KRB5CCNAME`. */
    kerberosCache: string
    /** Kerberos KDC url passed to FreeRDP (`/kerberos:kdc-url:`), for direct-realm setups. */
    kerberosKdc: string
    display: RdpKerberosDisplay
    width: number
    height: number
    cert: RdpKerberosCert
    /** Open an admin (`/admin`, console on Windows) session. */
    admin: boolean
    /** Extra FreeRDP arguments, whitespace separated (e.g. `/network:auto /sound`). Added last, no passwords here. */
    extraArgs: string
}

export interface RdpKerberosProfile extends ConnectableProfile {
    options: RdpKerberosOptions
}

export const RDP_KERBEROS_DEFAULT_OPTIONS: RdpKerberosOptions = {
    host: '',
    port: 3389,
    username: '',
    domain: '',
    kerberosPrincipal: '',
    authMode: 'password',
    requireNla: true,
    forceKerberos: true,
    autoKinit: true,
    freerdpCommand: '',
    embedWindow: false,
    kerberosCache: '',
    kerberosKdc: '',
    display: 'dynamic',
    width: 1280,
    height: 800,
    cert: 'tofu',
    admin: false,
    extraArgs: '',
}
