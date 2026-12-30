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
exports.RdpKerberosProfilesService = void 0;
const core_1 = require("@angular/core");
const tabby_core_1 = require("tabby-core");
const os_1 = require("os");
const options_1 = require("./options");
const launcher_1 = require("./launcher");
const address_1 = require("./address");
const embed_1 = require("./embed");
const settings_1 = require("./settings");
/**
 * "RDP (Kerberos)" profiles: they open a terminal tab that gets a Kerberos ticket with `kinit` if
 * needed, then runs FreeRDP 3 with Kerberos NLA (`/auth-pkg-list:kerberos`), so NTLM is never used.
 */
let RdpKerberosProfilesService = class RdpKerberosProfilesService extends tabby_core_1.QuickConnectProfileProvider {
    // ProfilesService depends on every profile provider (this one included), so it is looked up
    // when needed instead of injected here.
    constructor(injector, embedder) {
        super();
        this.injector = injector;
        this.embedder = embedder;
        this.id = options_1.RDP_KERBEROS_PROFILE_TYPE;
        this.name = 'RDP (Kerberos)';
        this.settingsComponent = settings_1.RdpKerberosProfileSettingsComponent;
        this.configDefaults = {
            options: { ...options_1.RDP_KERBEROS_DEFAULT_OPTIONS },
            clearServiceMessagesOnConnect: false,
        };
    }
    async getBuiltinProfiles() {
        return [{
                id: `${this.id}:template`,
                type: this.id,
                name: 'RDP (Kerberos)',
                icon: 'fas fa-desktop',
                options: { ...options_1.RDP_KERBEROS_DEFAULT_OPTIONS },
                isBuiltin: true,
                isTemplate: true,
            }];
    }
    async getNewTabParameters(profile) {
        if (!profile.options?.host) {
            throw new Error('This RDP profile has no host');
        }
        // A terminal tab that runs the runner script: kinit if needed, then FreeRDP with the
        // Kerberos arguments. Built as a "local" profile, so Tabby's own local terminal runs it.
        const options = { ...options_1.RDP_KERBEROS_DEFAULT_OPTIONS, ...profile.options };
        let embed = null;
        if (options.embedWindow && (0, os_1.platform)() === 'linux') {
            const plan = await this.embedder.prepare();
            if (plan) {
                embed = plan;
                // Keeps FreeRDP's window over the terminal tab's area, hidden with the tab.
                this.embedder.track(plan);
            }
            else {
                embed = { note: 'Embedding in the Tabby window is unavailable (xdotool or Tabby\'s X11 window not found; a Wayland-native Tabby does not support it) — the RDP window opens separately.' };
            }
        }
        const sessionOptions = await (0, launcher_1.localSessionOptions)(options, (0, os_1.platform)(), embed ?? undefined);
        const local = {
            id: `${this.id}:${profile.id ?? options.host}`,
            type: 'local',
            name: profile.name,
            icon: profile.icon ?? 'fas fa-desktop',
            options: sessionOptions,
            behaviorOnSessionEnd: 'close',
            disableDynamicTitle: true,
        };
        const params = await this.injector.get(tabby_core_1.ProfilesService).newTabParametersForProfile(local);
        if (!params) {
            throw new Error('Could not open a terminal tab for this RDP profile');
        }
        return params;
    }
    getSuggestedName(profile) {
        return profile.options?.host || null;
    }
    getDescription(profile) {
        const o = { ...options_1.RDP_KERBEROS_DEFAULT_OPTIONS, ...profile.options };
        if (!o.host) {
            return '';
        }
        const mode = o.authMode === 'remoteGuard' ? 'Kerberos ticket (Remote Credential Guard)'
            : o.authMode === 'restrictedAdmin' ? 'Kerberos ticket (Restricted Admin)'
                : 'Kerberos + password';
        return `${(0, address_1.formatAddress)(o.host, o.port || 3389)} · ${mode}`;
    }
    /** `user@host[:port]` typed in Tabby's quick connect. */
    quickConnect(query) {
        const at = query.lastIndexOf('@');
        const address = (0, address_1.parseAddress)(query.slice(at + 1));
        if (!address) {
            return null;
        }
        const username = at > 0 ? query.slice(0, at).trim() : '';
        // Split DOMAIN\user into FreeRDP's user name and domain fields.
        const backslash = username.indexOf('\\');
        const domain = backslash > 0 ? username.slice(0, backslash) : '';
        const user = backslash > 0 ? username.slice(backslash + 1) : username;
        return {
            name: query.trim(),
            type: this.id,
            options: {
                host: address.host,
                port: address.port,
                username: user,
                domain,
            },
        };
    }
    intoQuickConnectString(profile) {
        const o = profile.options;
        if (!o.host) {
            return null;
        }
        const username = o.username ? (o.domain && !o.username.includes('@') ? `${o.domain}\\${o.username}` : o.username) : '';
        return `${username ? `${username}@` : ''}${(0, address_1.formatAddress)(o.host, o.port || 3389)}`;
    }
};
exports.RdpKerberosProfilesService = RdpKerberosProfilesService;
exports.RdpKerberosProfilesService = RdpKerberosProfilesService = __decorate([
    (0, core_1.Injectable)({ providedIn: 'root' }),
    __metadata("design:paramtypes", [core_1.Injector, embed_1.RdpWindowEmbedder])
], RdpKerberosProfilesService);
