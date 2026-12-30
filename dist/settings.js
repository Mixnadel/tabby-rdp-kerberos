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
exports.RdpKerberosProfileSettingsComponent = void 0;
const core_1 = require("@angular/core");
const options_1 = require("./options");
const address_1 = require("./address");
/**
 * The profile's fields in Tabby's profile editor, plain DOM like the rest of the plugin: name,
 * group, icon and color are Tabby's own fields. The address stays a draft until Save validates it.
 * A template or an older config may miss fields, so every read defaults them.
 */
let RdpKerberosProfileSettingsComponent = class RdpKerberosProfileSettingsComponent {
    constructor(element) {
        this.element = element;
    }
    ngOnInit() {
        const o = this.profile.options;
        const d = options_1.RDP_KERBEROS_DEFAULT_OPTIONS;
        const root = this.element.nativeElement;
        root.innerHTML = `
            <div class="mb-3">
                <label>Address</label>
                <input class="form-control" name="address" spellcheck="false" placeholder="e.g. 192.168.1.20, or pc.corp.local:3389">
                <div class="text-danger small" data-for="address"></div>
            </div>
            <div class="mb-3">
                <label>User name</label>
                <input class="form-control" name="username" spellcheck="false" placeholder="Optional; asked when connecting. DOMAIN\\user works too">
            </div>
            <div class="mb-3">
                <label>Domain</label>
                <input class="form-control" name="domain" spellcheck="false" placeholder="e.g. CORP or corp.local">
            </div>` + `
            <h5>Kerberos</h5>
            <div class="mb-3">
                <label>Authentication</label>
                <select class="form-control" name="authMode">
                    <option value="password">Kerberos + password (asks in the terminal)</option>
                    <option value="remoteGuard">Kerberos ticket only — Remote Credential Guard</option>
                    <option value="restrictedAdmin">Kerberos ticket only — Restricted Admin</option>
                </select>
                <div class="text-muted small">Every mode authenticates with Kerberos only; NTLM is never offered. "Password" also asks for the account password to sign in on the server; the ticket-only modes need the server to allow them (Remote Credential Guard / Restricted Admin).</div>
            </div>
            <div class="mb-3">
                <label>Kerberos principal</label>
                <input class="form-control" name="kerberosPrincipal" spellcheck="false" placeholder="Optional; default: user@DOMAIN">
                <div class="text-muted small">The principal kinit signs in as, e.g. ivanov@CORP.LOCAL.</div>
            </div>
            <div class="mb-3 form-check">
                <input class="form-check-input" type="checkbox" id="rdp-kb-force" checked>
                <label class="form-check-label" for="rdp-kb-force">Kerberos only — block NTLM</label>
                <div class="text-muted small">Passes <code>/auth-pkg-list:kerberos</code> to FreeRDP.</div>
            </div>
            <div class="mb-3 form-check">
                <input class="form-check-input" type="checkbox" id="rdp-kb-nla" checked>
                <label class="form-check-label" for="rdp-kb-nla">Require Network Level Authentication</label>
                <div class="text-muted small">NLA (<code>/sec:nla</code>) is where Kerberos authentication happens.</div>
            </div>
            <div class="mb-3 form-check">
                <input class="form-check-input" type="checkbox" id="rdp-kb-kinit" checked>
                <label class="form-check-label" for="rdp-kb-kinit">Run kinit when there is no ticket</label>
            </div>` + `
            <h5>Display</h5>
            <div class="mb-3">
                <label>Screen</label>
                <select class="form-control" name="display">
                    <option value="dynamic">Resize with the window (dynamic resolution)</option>
                    <option value="scale">Fixed resolution, scaled to fit</option>
                    <option value="fullscreen">Full screen</option>
                    <option value="custom">Custom size</option>
                </select>
            </div>
            <div class="mb-3 form-check">
                <input class="form-check-input" type="checkbox" id="rdp-kb-embed">
                <label class="form-check-label" for="rdp-kb-embed">Open the RDP window inside Tabby</label>
                <div class="text-muted small">Experimental: Linux with X11/XWayland and <code>xdotool</code>. The RDP window is embedded over this tab's area and follows it. Without it (or on Wayland-native Tabby) the window opens separately.</div>
            </div>
            <div class="mb-3 d-flex gap-3" data-size-inputs hidden>
                <div class="w-50">
                    <label>Width</label>
                    <input class="form-control" name="width" type="number" min="200" max="7680">
                </div>
                <div class="w-50">
                    <label>Height</label>
                    <input class="form-control" name="height" type="number" min="200" max="4320">
                </div>
            </div>
            <div class="mb-3">
                <label>Server certificate</label>
                <select class="form-control" name="cert">
                    <option value="tofu">Trust on first use</option>
                    <option value="ignore">Accept any certificate (not recommended)</option>
                </select>
            </div>
            <div class="mb-3 form-check">
                <input class="form-check-input" type="checkbox" id="rdp-kb-admin">
                <label class="form-check-label" for="rdp-kb-admin">Admin session (console)</label>
            </div>` + `
            <h5>Advanced</h5>
            <div class="mb-3">
                <label>FreeRDP binary</label>
                <input class="form-control" name="freerdpCommand" spellcheck="false" placeholder="Optional; auto-detected: xfreerdp3, xfreerdp">
                <div class="text-muted small">FreeRDP 3 with Kerberos NLA support is required.</div>
            </div>
            <div class="mb-3">
                <label>Kerberos credential cache</label>
                <input class="form-control" name="kerberosCache" spellcheck="false" placeholder="Optional; default: system (KRB5CCNAME)">
            </div>
            <div class="mb-3">
                <label>Kerberos KDC url</label>
                <input class="form-control" name="kerberosKdc" spellcheck="false" placeholder="Optional, e.g. krbtgt://dc.corp.local; FreeRDP ≥ 3.9">
            </div>
            <div class="mb-3">
                <label>Extra FreeRDP arguments</label>
                <input class="form-control" name="extraArgs" spellcheck="false" placeholder="Optional, e.g. /network:auto /sound:sys:alsa">
                <div class="text-muted small">Whitespace separated, added last. Do not put passwords here.</div>
            </div>`;
        const field = (name) => root.querySelector(`[name="${name}"]`);
        const checkbox = (id) => root.querySelector(`#${id}`);
        // Connection. The address is committed in save() once validated.
        this.addressInput = field('address');
        const port = o.port || d.port;
        this.addressInput.value = o.host ? (port !== 3389 ? `${o.host}:${port}` : o.host) : '';
        this.addressInput.addEventListener('input', () => {
            const text = this.addressInput.value;
            root.querySelector('[data-for=address]').textContent = text.trim() && !(0, address_1.parseAddress)(text) ? 'This doesn\'t look like an address.' : '';
        });
        field('username').value = o.username ?? '';
        field('username').addEventListener('input', () => { o.username = field('username').value.trim(); });
        field('domain').value = o.domain ?? '';
        field('domain').addEventListener('input', () => { o.domain = field('domain').value.trim(); });
        // Kerberos
        const authMode = field('authMode');
        authMode.addEventListener('change', () => { o.authMode = authMode.value; });
        field('kerberosPrincipal').value = o.kerberosPrincipal ?? '';
        field('kerberosPrincipal').addEventListener('input', () => { o.kerberosPrincipal = field('kerberosPrincipal').value.trim(); });
        const force = checkbox('rdp-kb-force');
        force.addEventListener('change', () => { o.forceKerberos = force.checked; });
        const nla = checkbox('rdp-kb-nla');
        nla.addEventListener('change', () => { o.requireNla = nla.checked; });
        const kinit = checkbox('rdp-kb-kinit');
        kinit.addEventListener('change', () => { o.autoKinit = kinit.checked; });
        // Display
        const display = field('display');
        const sizeInputs = root.querySelector('[data-size-inputs]');
        const sizeChanged = () => { sizeInputs.hidden = display.value !== 'custom'; };
        display.addEventListener('change', () => { o.display = display.value; sizeChanged(); });
        const embed = checkbox('rdp-kb-embed');
        embed.addEventListener('change', () => { o.embedWindow = embed.checked; });
        field('width').addEventListener('input', () => { o.width = parseInt(field('width').value, 10) || d.width; });
        field('height').addEventListener('input', () => { o.height = parseInt(field('height').value, 10) || d.height; });
        field('cert').addEventListener('change', () => {
            o.cert = field('cert').value;
        });
        const admin = checkbox('rdp-kb-admin');
        admin.addEventListener('change', () => { o.admin = admin.checked; });
        // Advanced
        field('freerdpCommand').addEventListener('input', () => { o.freerdpCommand = field('freerdpCommand').value.trim(); });
        field('kerberosCache').addEventListener('input', () => { o.kerberosCache = field('kerberosCache').value.trim(); });
        field('kerberosKdc').addEventListener('input', () => { o.kerberosKdc = field('kerberosKdc').value.trim(); });
        field('extraArgs').addEventListener('input', () => { o.extraArgs = field('extraArgs').value.trim(); });
        // Values after the listeners, all defaulted.
        authMode.value = o.authMode ?? d.authMode;
        display.value = o.display ?? d.display;
        field('cert').value = o.cert === 'ignore' ? 'ignore' : 'tofu';
        force.checked = o.forceKerberos !== false;
        nla.checked = o.requireNla !== false;
        kinit.checked = o.autoKinit !== false;
        admin.checked = !!o.admin;
        embed.checked = !!o.embedWindow;
        field('freerdpCommand').value = o.freerdpCommand ?? '';
        field('kerberosCache').value = o.kerberosCache ?? '';
        field('kerberosKdc').value = o.kerberosKdc ?? '';
        field('extraArgs').value = o.extraArgs ?? '';
        field('width').value = String(o.width || d.width);
        field('height').value = String(o.height || d.height);
        sizeChanged();
    }
    save() {
        if (this.addressInput) {
            const text = this.addressInput.value.trim();
            const address = (0, address_1.parseAddress)(text);
            const error = text && !address ? 'This doesn\'t look like an address.' : '';
            this.element.nativeElement.querySelector('[data-for=address]').textContent = error;
            if (error) {
                this.addressInput.focus();
                // Tabby invokes this synchronous hook before closing the editor; throwing stops Save.
                throw new Error(`Cannot save this RDP profile: ${error}`);
            }
            const o = this.profile.options;
            // A blank address is allowed in a group's or the type's defaults (useful there): it
            // clears the destination instead of retaining it.
            o.host = address?.host ?? '';
            if (address) {
                o.port = address.port;
            }
        }
    }
};
exports.RdpKerberosProfileSettingsComponent = RdpKerberosProfileSettingsComponent;
exports.RdpKerberosProfileSettingsComponent = RdpKerberosProfileSettingsComponent = __decorate([
    (0, core_1.Component)({
        selector: 'rdp-kerberos-profile-settings',
        template: '',
    }),
    __metadata("design:paramtypes", [core_1.ElementRef])
], RdpKerberosProfileSettingsComponent);
