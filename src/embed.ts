import { Injectable, NgZone } from '@angular/core'
import { execFile } from 'child_process'
import { randomBytes } from 'crypto'
import { AppService } from 'tabby-core'
import { childRect } from './geometry'

/** How the RDP window is embedded: `/parent-window` into Tabby's own X11 window. */
export interface EmbedSetup {
    /** Unique window-title token, also how the FreeRDP window is found later. */
    title: string
    /** Tabby's X11 window id, the parent for the FreeRDP window. */
    parentWindow: string
}

export interface EmbedPlan extends EmbedSetup {
    /** A note the runner prints in the terminal tab. */
    note: string
}

async function xdotool (args: string[]): Promise<string> {
    return new Promise(resolve => {
        execFile('xdotool', args, { timeout: 2000, windowsHide: true }, (error, stdout) => {
            resolve(error ? '' : String(stdout))
        })
    })
}

/** A window's actual on-screen position and size (getwindowgeometry lies for child windows). */
async function windowRect (id: string): Promise<string> {
    return new Promise(resolve => {
        execFile('xwininfo', ['-id', id], { timeout: 2000, windowsHide: true }, (error, stdout) => {
            if (error) {
                resolve('')
                return
            }
            const text = String(stdout)
            const x = text.match(/Absolute upper-left X:\s+(\d+)/)?.[1] ?? '?'
            const y = text.match(/Absolute upper-left Y:\s+(\d+)/)?.[1] ?? '?'
            const w = text.match(/\n\s*Width:\s+(\d+)/)?.[1] ?? '?'
            const h = text.match(/\n\s*Height:\s+(\d+)/)?.[1] ?? '?'
            resolve(`${x},${y} ${w}x${h}`)
        })
    })
}

/** Runs a repeating asynchronous poll, stopping when it returns false or attempts run out. */
function poll (everyMs: number, step: () => boolean | Promise<boolean>, maxAttempts = 0): { stop: () => void } {
    let stopped = false
    let timer: any = null
    let attempts = 0
    const run = () => {
        if (stopped) {
            return
        }
        attempts++
        Promise.resolve(step()).then(keep => {
            if (stopped) {
                return
            }
            if (keep && (!maxAttempts || attempts < maxAttempts)) {
                timer = setTimeout(run, everyMs)
            }
        })
    }
    run()
    return { stop: () => { stopped = true; clearTimeout(timer) } }
}

/**
 * Embeds FreeRDP's window in the Tabby window (Linux, X11/XWayland, experimental). The FreeRDP
 * window is created as a child of Tabby's X11 window (`/parent-window`), then kept exactly over
 * the tab's content area and mapped/unmapped with the tab's visibility. If anything (a
 * Wayland-native app, missing xdotool) prevents it, the connection simply opens in its own
 * window and the runner says so.
 */
@Injectable({ providedIn: 'root' })
export class RdpWindowEmbedder {
    constructor (private app: AppService, private zone: NgZone) { }

    /** Finds Tabby's X11 window. Nothing (null) if xdotool or the window cannot be found. */
    async prepare (): Promise<EmbedPlan | null> {
        const title = `tabby-rdp-kb-${randomBytes(4).toString('hex')}`
        const search = (args: string[]) =>
            xdotool(['search', '--onlyvisible', ...args]).then(out => out.trim().split('\n').filter(Boolean))
        // Electron sets WM_CLASS from the app name; try both spellings, then the window title.
        const window = (await search(['--class', 'tabby']))[0]
            ?? (await search(['--class', 'Tabby']))[0]
            ?? (await search(['--class', 'com.eugeny.tabby']))[0]
            ?? (await search(['--name', 'Tabby']))[0]
            ?? ''
        if (!window) {
            console.log(`[rdp-kb-embed] prepare: no Tabby X11 window found (xdotool missing or Wayland-native Tabby)`)
            return null
        }
        console.log(`[rdp-kb-embed] prepare: Tabby window ${window}, title token ${title}`)
        return { title, parentWindow: window, note: 'The RDP window is embedded in the Tabby window (experimental).' }
    }

    /**
     * Follows a connection from its terminal tab to the end: finds the tab by the title token,
     * then polls for FreeRDP's window and keeps it over the tab's content area, unmapped while
     * the tab is not visible.
     */
    track (setup: EmbedSetup): void {
        const log = (message: string) => console.log(`[rdp-kb-embed] ${setup.title}: ${message}`)
        const token = `/title:${setup.title}`
        const stoppers: Array<{ stop: () => void }> = []
        let placed = false
        const cleanup = () => {
            log('stopped')
            stoppers.forEach(s => s.stop())
        }
        this.zone.runOutsideAngular(() => {
            // The terminal tab, which the profile opens right after this (a minute to appear).
            // Tabby wraps tabs in split containers, so look inside them too.
            stoppers.push(poll(500, () => {
                const tabs: any[] = []
                for (const t of this.app.tabs as any[]) {
                    tabs.push(t)
                    if (typeof t.getAllTabs === 'function') {
                        tabs.push(...t.getAllTabs())
                    }
                }
                const tab = tabs.find(t =>
                    Array.isArray(t.profile?.options?.args) && t.profile.options.args.includes(token))
                if (!tab) {
                    return true // not open yet
                }
                log('tab found')
                tab.destroyed$.subscribe(cleanup)
                const element = (tab as any).element?.nativeElement as HTMLElement | undefined
                if (!element) {
                    log('tab has no DOM element')
                    return false
                }
                // The FreeRDP window appears once the connection is up (kinit, NLA): four minutes.
                stoppers.push(poll(500, () => {
                    if (!placed) {
                        return xdotool(['search', '--name', setup.title]).then(out => {
                            if (out.trim()) {
                                const windowId = out.trim().split('\n')[0]
                                log(`window found: ${windowId}`)
                                // Make it a child of Tabby's window ourselves: xfreerdp does this
                                // natively with /parent-window, but older builds ignore the
                                // flag, and re-parenting an already-embedded window is a no-op.
                                return xdotool(['windowreparent', windowId, setup.parentWindow]).then(() => {
                                    this.followWindow(element, windowId, tab, setup, stoppers, cleanup)
                                    placed = true
                                    return !placed
                                })
                            }
                            return !placed
                        })
                    }
                    return false
                }, 480))
                return false
            }, 120))
        })
    }

    /** Keeps one found FreeRDP window over the tab's content area until it (or the tab) is gone. */
    private followWindow (element: HTMLElement, rdpWindow: string, tab: any, setup: EmbedSetup, stoppers: Array<{ stop: () => void }>, cleanup: () => void): void {
        let lastGeometry = ''
        let windowGoneSince = 0
        // Tabby parks inactive tabs far off-screen instead of display:none: them, so visibility
        // comes from the tab's own state, with the parking position as a second guard.
        let tabVisible = false
        try {
            tab.visibility$.subscribe((v: boolean) => { tabVisible = v })
        } catch {
            tabVisible = true
        }
        const parseRect = (text: string) => text.match(/^(-?\d+),(-?\d+) (\d+)x(\d+)$/)
        stoppers.push(poll(250, () => {
            if (!rdpWindow) {
                return false
            }
            return xdotool(['getwindowname', rdpWindow]).then(name => {
                // The session ended: the window is gone for good, stop following.
                if (!name && windowGoneSince && Date.now() - windowGoneSince > 3000) {
                    cleanup()
                    return false
                }
                windowGoneSince = name ? 0 : (windowGoneSince || Date.now())
                const rect = element.getBoundingClientRect()
                const visible = tabVisible && element.offsetParent !== null && rect.width > 0 &&
                    rect.height > 0 && rect.left > -5000
                const target = visible ? JSON.stringify(childRect(rect, window.devicePixelRatio)) : 'hidden'
                if (target !== lastGeometry) {
                    lastGeometry = target
                    if (!visible) {
                        console.log(`[rdp-kb-embed] ${rdpWindow}: hidden`)
                        return xdotool(['windowunmap', rdpWindow]).then(() => true)
                    }
                    const { x, y, width, height } = JSON.parse(target)
                    console.log(`[rdp-kb-embed] ${rdpWindow}: place at ${x},${y} ${width}x${height}`)
                    // Map first: a move on an unmapped window can silently not apply.
                    const place = () => xdotool(['windowmap', rdpWindow,
                        'windowmove', rdpWindow, String(x), String(y),
                        'windowsize', rdpWindow, String(width), String(height)])
                    return place().then(async () => {
                        // A move racing the window's first appearance can be lost: verify the
                        // real on-screen position and place once more if it is off.
                        const [child, parent] = await Promise.all([
                            windowRect(rdpWindow), windowRect(setup.parentWindow)])
                        const c = parseRect(child ?? '')
                        const p = parseRect(parent ?? '')
                        const rel = c && p ? { x: Number(c[1]) - Number(p[1]), y: Number(c[2]) - Number(p[2]) } : null
                        if (rel && (Math.abs(rel.x - x) > 4 || Math.abs(rel.y - y) > 4)) {
                            console.log(`[rdp-kb-embed] ${rdpWindow}: re-place (was at ${rel.x},${rel.y})`)
                            await place()
                        }
                        return true
                    })
                }
                return true
            })
        }))
    }
}
