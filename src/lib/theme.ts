export const THEME_COOKIE = "ws_theme";
export const THEMES = ["light", "dark", "contrast"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_LABEL: Record<Theme, string> = { light: "Sáng", dark: "Tối", contrast: "Tương phản cao" };
export const parseTheme = (v: string | undefined): Theme => ((THEMES as readonly string[]).includes(v ?? "") ? (v as Theme) : "light");
