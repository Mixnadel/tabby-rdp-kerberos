/** Window geometry helpers, free of Tabby imports so tests can run them in plain Node. */

/**
 * A DOM element's viewport rectangle in the parent X window's coordinates, which is where an
 * embedded child window (`/parent-window`) lives. The web content fills the whole client window,
 * so only the device pixel ratio bridges CSS pixels and X11 pixels.
 */
export function childRect (rect: { left: number, top: number, width: number, height: number }, devicePixelRatio: number): {
    x: number, y: number, width: number, height: number,
} {
    return {
        x: Math.round(rect.left * devicePixelRatio),
        y: Math.round(rect.top * devicePixelRatio),
        width: Math.round(rect.width * devicePixelRatio),
        height: Math.round(rect.height * devicePixelRatio),
    }
}
