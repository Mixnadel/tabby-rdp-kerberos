import { Injectable, Injector } from '@angular/core'
import {
    BaseTabComponent, NewTabParameters, PartialProfile, ProfilesService,
    QuickConnectProfileProvider,
} from 'tabby-core'
import type { LocalProfile } from 'tabby-local'
import { platform } from 'os'
import { RdpKerberosOptions, RdpKerberosProfile, RDP_KERBEROS_DEFAULT_OPTIONS, RDP_KERBEROS_PROFILE_TYPE } from './options'
import { localSessionOptions, EmbedFlags } from './launcher'
import { parseAddress, formatAddress } from './address'
import { RdpWindowEmbedder } from './embed'
import { RdpKerberosProfileSettingsComponent } from './settings'

/**
 * "RDP (Kerberos)" profiles: they open a terminal tab that gets a Kerberos ticket with `kinit` if
 * needed, then runs FreeRDP 3 with Kerberos NLA (`/auth-pkg-list:kerberos`), so NTLM is never used.
 */
@Injectable({ providedIn: 'root' })
export class RdpKerberosProfilesService extends QuickConnectProfileProvider<RdpKerberosProfile> {
    override id = RDP_KERBEROS_PROFILE_TYPE
    override name = 'RDP (Kerberos)'
    override settingsComponent = RdpKerberosProfileSettingsComponent
    override configDefaults = {
        options: { ...RDP_KERBEROS_DEFAULT_OPTIONS },
        clearServiceMessagesOnConnect: false,
    }

    // ProfilesService depends on every profile provider (this one included), so it is looked up
    // when needed instead of injected here.
    constructor (private injector: Injector, private embedder: RdpWindowEmbedder) {
        super()
    }

    async getBuiltinProfiles (): Promise<PartialProfile<RdpKerberosProfile>[]> {
        return [{
            id: `${this.id}:template`,
            type: this.id,
            name: 'RDP (Kerberos)',
            icon: 'fas fa-desktop',
            options: { ...RDP_KERBEROS_DEFAULT_OPTIONS },
            isBuiltin: true,
            isTemplate: true,
        }]
    }

    async getNewTabParameters (profile: RdpKerberosProfile): Promise<NewTabParameters<BaseTabComponent>> {
        if (!profile.options?.host) {
            throw new Error('This RDP profile has no host')
        }
        // A terminal tab that runs the runner script: kinit if needed, then FreeRDP with the
        // Kerberos arguments. Built as a "local" profile, so Tabby's own local terminal runs it.
        const options = { ...RDP_KERBEROS_DEFAULT_OPTIONS, ...profile.options }
        let embed: EmbedFlags | null = null
        if (options.embedWindow && platform() === 'linux') {
            const plan = await this.embedder.prepare()
            if (plan) {
                embed = plan
                // Keeps FreeRDP's window over the terminal tab's area, hidden with the tab.
                this.embedder.track(plan)
            } else {
                embed = { note: 'Embedding in the Tabby window is unavailable (xdotool or Tabby\'s X11 window not found; a Wayland-native Tabby does not support it) — the RDP window opens separately.' }
            }
        }
        const sessionOptions = await localSessionOptions(options, platform(), embed ?? undefined)
        const local: PartialProfile<LocalProfile> = {
            id: `${this.id}:${profile.id ?? options.host}`,
            type: 'local',
            name: profile.name,
            icon: profile.icon ?? 'fas fa-desktop',
            options: sessionOptions,
            behaviorOnSessionEnd: 'close',
            disableDynamicTitle: true,
        }
        const params = await this.injector.get(ProfilesService).newTabParametersForProfile(local)
        if (!params) {
            throw new Error('Could not open a terminal tab for this RDP profile')
        }
        return params
    }

    override getSuggestedName (profile: PartialProfile<RdpKerberosProfile>): string | null {
        return profile.options?.host || null
    }

    getDescription (profile: PartialProfile<RdpKerberosProfile>): string {
        const o = { ...RDP_KERBEROS_DEFAULT_OPTIONS, ...profile.options } as RdpKerberosOptions
        if (!o.host) {
            return ''
        }
        const mode = o.authMode === 'remoteGuard' ? 'Kerberos ticket (Remote Credential Guard)'
            : o.authMode === 'restrictedAdmin' ? 'Kerberos ticket (Restricted Admin)'
                : 'Kerberos + password'
        return `${formatAddress(o.host, o.port || 3389)} · ${mode}`
    }

    /** `user@host[:port]` typed in Tabby's quick connect. */
    quickConnect (query: string): PartialProfile<RdpKerberosProfile> | null {
        const at = query.lastIndexOf('@')
        const address = parseAddress(query.slice(at + 1))
        if (!address) {
            return null
        }
        const username = at > 0 ? query.slice(0, at).trim() : ''
        // Split DOMAIN\user into FreeRDP's user name and domain fields.
        const backslash = username.indexOf('\\')
        const domain = backslash > 0 ? username.slice(0, backslash) : ''
        const user = backslash > 0 ? username.slice(backslash + 1) : username
        return {
            name: query.trim(),
            type: this.id,
            options: {
                host: address.host,
                port: address.port,
                username: user,
                domain,
            },
        }
    }

    intoQuickConnectString (profile: RdpKerberosProfile): string | null {
        const o = profile.options
        if (!o.host) {
            return null
        }
        const username = o.username ? (o.domain && !o.username.includes('@') ? `${o.domain}\\${o.username}` : o.username) : ''
        return `${username ? `${username}@` : ''}${formatAddress(o.host, o.port || 3389)}`
    }
}
