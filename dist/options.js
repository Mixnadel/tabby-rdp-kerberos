"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RDP_KERBEROS_DEFAULT_OPTIONS = exports.RDP_KERBEROS_PROFILE_TYPE = void 0;
exports.RDP_KERBEROS_PROFILE_TYPE = 'rdp-kerberos';
exports.RDP_KERBEROS_DEFAULT_OPTIONS = {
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
};
