export const THEME_COOKIE = "ws_theme";
/** "system": theo cài đặt của hệ điều hành (tối khi máy ở chế độ tối, tương phản cao khi máy bật tương phản). */
export const THEMES = ["system", "light", "dark", "contrast"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_LABEL: Record<Theme, string> = { system: "Theo hệ thống", light: "Sáng", dark: "Tối", contrast: "Tương phản cao" };
export const DEFAULT_THEME: Theme = "system";
export const parseTheme = (v: string | undefined): Theme => ((THEMES as readonly string[]).includes(v ?? "") ? (v as Theme) : DEFAULT_THEME);
