/**
 * Scroll progress (0–1) at which the falling ball starts to break apart, has
 * burnt into embers, and has formed the logo. Kept apart from ballScene.ts
 * so the page can use it without downloading the 3D engine (three.js).
 */
export const P = { dissolveStart: 0.68, dissolveEnd: 0.83, formEnd: 0.95 } as const;
