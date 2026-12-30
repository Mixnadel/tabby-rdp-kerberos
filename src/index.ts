import { ApplicationRef, ComponentFactoryResolver, Injector, NgModule } from '@angular/core'
import TabbyCoreModule from 'tabby-core'
import { AppService, ProfileProvider, ProfilesService } from 'tabby-core'
import { RdpKerberosProfilesService } from './profile'
import { RdpKerberosProfileSettingsComponent } from './settings'
import { RDP_KERBEROS_DEFAULT_OPTIONS, RDP_KERBEROS_PROFILE_TYPE, RdpKerberosProfile } from './options'

/**
 * tabby-rdp-kerberos: "RDP (Kerberos)" profiles that connect through FreeRDP 3 with Kerberos NLA
 * (`/auth-pkg-list:kerberos`, so NTLM is never offered). Opening one runs a terminal tab that
 * signs in with kinit if there is no Kerberos ticket, then launches FreeRDP with the profile's
 * arguments; the RDP session opens in FreeRDP's own window and the tab keeps its diagnostics.
 */
@NgModule({
    imports: [TabbyCoreModule],
    providers: [
        // "RDP (Kerberos)" profiles in Settings › Profiles and connections.
        { provide: ProfileProvider, useExisting: RdpKerberosProfilesService, multi: true },
    ],
    declarations: [RdpKerberosProfileSettingsComponent],
})
export default class RdpKerberosModule {
    constructor (provider: RdpKerberosProfilesService, injector: Injector) {
        // A handle for tests and troubleshooting from DevTools.
        ;(window as any).__rdpKerberos = {
            provider,
            /** The ids of every registered profile provider, this one included. */
            providers: async () => (await injector.get(ProfilesService).getProviders()).map((p: any) => p.id),
            quickConnect: (query: string) => provider.quickConnect(query),
            /** Every open tab and its terminal profile's command line, for troubleshooting. */
            tabs: () => injector.get(AppService).tabs.map((t: any) => ({
                type: t.constructor.name,
                command: t.profile?.options?.command,
                args: t.profile?.options?.args,
            })),
            /** Opens a profile with the given options, like clicking it in the profiles list. */
            open: (options: any) => injector.get(ProfilesService).openNewTabForProfile({
                name: options.host,
                type: RDP_KERBEROS_PROFILE_TYPE,
                options,
            } as any),
            /** Instantiates the profile settings form with a test profile, as the profile editor does. */
            testSettings: () => {
                try {
                    const resolver = injector.get(ComponentFactoryResolver)
                    const ref = resolver.resolveComponentFactory(RdpKerberosProfileSettingsComponent).create(injector)
                    ref.instance.profile = {
                        type: RDP_KERBEROS_PROFILE_TYPE,
                        name: 'test',
                        options: { ...RDP_KERBEROS_DEFAULT_OPTIONS, host: 'pc.corp.local', username: 'ivanov', domain: 'CORP' },
                    } as RdpKerberosProfile
                    injector.get(ApplicationRef).attachView(ref.hostView)
                    document.body.appendChild((ref.hostView as any).rootNodes[0])
                    ;(window as any).__rdpKbTestRef = ref
                    return 'created'
                } catch (e) {
                    return 'ERROR ' + (e as Error).message
                }
            },
        }
    }
}
