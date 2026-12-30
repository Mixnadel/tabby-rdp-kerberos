"use strict";
/** Window geometry helpers, free of Tabby imports so tests can run them in plain Node. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.childRect = childRect;
/**
 * A DOM element's viewport rectangle in the parent X window's coordinates, which is where an
 * embedded child window (`/parent-window`) lives. The web content fills the whole client window,
 * so only the device pixel ratio bridges CSS pixels and X11 pixels.
 */
function childRect(rect, devicePixelRatio) {
    return {
        x: Math.round(rect.left * devicePixelRatio),
        y: Math.round(rect.top * devicePixelRatio),
        width: Math.round(rect.width * devicePixelRatio),
        height: Math.round(rect.height * devicePixelRatio),
    };
}
