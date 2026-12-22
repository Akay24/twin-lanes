export type GameState = 'MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
export const PALETTE = { bgDeep: 0x0f172a, panel: 0x1e293b, accent: 0x38bdf8, accentLight: 0xbae6fd, danger: 0xf97316, textPrimary: '#f8fafc', textSecondary: '#94a3b8', textMuted: '#64748b', accentCss: '#38bdf8' } as const;
export const GAME_CONSTANTS = { GAME_ID: 'GAME-007', TITLE: 'TWIN LANES', STORAGE_KEY: 'twin_lanes_v1', FONT_FAMILY: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif", MONO_FAMILY: "'SF Mono', 'Fira Code', Consolas, monospace" } as const;
export const SCENES = { BOOT: 'BootScene', PRELOAD: 'PreloadScene', MENU: 'MenuScene', GAME: 'GameScene', PAUSE: 'PauseScene', GAME_OVER: 'GameOverScene' } as const;
