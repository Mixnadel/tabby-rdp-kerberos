"use strict";
/** Address parsing and formatting, free of Tabby imports so tests can run it in plain Node. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseAddress = parseAddress;
exports.formatAddress = formatAddress;
/** `host`, `host:port`, `[ipv6]` or `[ipv6]:port`. */
function parseAddress(text) {
    const m = /^\[([^\]]+)\](?::(\d+))?$|^([^:\s]+)(?::(\d+))?$/.exec(text.trim());
    const host = m?.[1] ?? m?.[3];
    const port = Number(m?.[2] ?? m?.[4] ?? 3389);
    return host && Number.isInteger(port) && port >= 1 && port <= 65535 ? { host, port } : null;
}
/** The address as the form shows it: IPv6 hosts in brackets, the default port left out. */
function formatAddress(host, port) {
    const address = host.includes(':') ? `[${host}]` : host;
    return port && port !== 3389 ? `${address}:${port}` : address;
}
