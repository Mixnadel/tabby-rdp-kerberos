"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@angular/core");
const tabby_core_1 = require("tabby-core");
const tabby_core_2 = require("tabby-core");
const profile_1 = require("./profile");
const settings_1 = require("./settings");
const options_1 = require("./options");
/**
 * tabby-rdp-kerberos: "RDP (Kerberos)" profiles that connect through FreeRDP 3 with Kerberos NLA
 * (`/auth-pkg-list:kerberos`, so NTLM is never offered). Opening one runs a terminal tab that
 * signs in with kinit if there is no Kerberos ticket, then launches FreeRDP with the profile's
 * arguments; the RDP session opens in FreeRDP's own window and the tab keeps its diagnostics.
 */
let RdpKerberosModule = class RdpKerberosModule {
    constructor(provider, injector) {
        // A handle for tests and troubleshooting from DevTools.
        ;
        window.__rdpKerberos = {
            provider,
            /** The ids of every registered profile provider, this one included. */
            providers: async () => (await injector.get(tabby_core_2.ProfilesService).getProviders()).map((p) => p.id),
            quickConnect: (query) => provider.quickConnect(query),
            /** Every open tab and its terminal profile's command line, for troubleshooting. */
            tabs: () => injector.get(tabby_core_2.AppService).tabs.map((t) => ({
                type: t.constructor.name,
                command: t.profile?.options?.command,
                args: t.profile?.options?.args,
            })),
            /** Opens a profile with the given options, like clicking it in the profiles list. */
            open: (options) => injector.get(tabby_core_2.ProfilesService).openNewTabForProfile({
                name: options.host,
                type: options_1.RDP_KERBEROS_PROFILE_TYPE,
                options,
            }),
            /** Instantiates the profile settings form with a test profile, as the profile editor does. */
            testSettings: () => {
                try {
                    const resolver = injector.get(core_1.ComponentFactoryResolver);
                    const ref = resolver.resolveComponentFactory(settings_1.RdpKerberosProfileSettingsComponent).create(injector);
                    ref.instance.profile = {
                        type: options_1.RDP_KERBEROS_PROFILE_TYPE,
                        name: 'test',
                        options: { ...options_1.RDP_KERBEROS_DEFAULT_OPTIONS, host: 'pc.corp.local', username: 'ivanov', domain: 'CORP' },
                    };
                    injector.get(core_1.ApplicationRef).attachView(ref.hostView);
                    document.body.appendChild(ref.hostView.rootNodes[0]);
                    window.__rdpKbTestRef = ref;
                    return 'created';
                }
                catch (e) {
                    return 'ERROR ' + e.message;
                }
            },
        };
    }
};
RdpKerberosModule = __decorate([
    (0, core_1.NgModule)({
        imports: [tabby_core_1.default],
        providers: [
            // "RDP (Kerberos)" profiles in Settings › Profiles and connections.
            { provide: tabby_core_2.ProfileProvider, useExisting: profile_1.RdpKerberosProfilesService, multi: true },
        ],
        declarations: [settings_1.RdpKerberosProfileSettingsComponent],
    }),
    __metadata("design:paramtypes", [profile_1.RdpKerberosProfilesService, core_1.Injector])
], RdpKerberosModule);
exports.default = RdpKerberosModule;
