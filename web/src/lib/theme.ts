export type Theme = "dark" | "light";

export const getTheme = (): Theme => (localStorage.getItem("remi.theme") === "light" ? "light" : "dark");

export function applyTheme(t: Theme) {
  document.documentElement.classList.toggle("light", t === "light");
  document.documentElement.classList.toggle("dark", t === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "light" ? "#f4f6fb" : "#080B14");
}

export function setTheme(t: Theme) {
  localStorage.setItem("remi.theme", t);
  applyTheme(t);
  window.dispatchEvent(new CustomEvent("remi-theme", { detail: t }));
}
