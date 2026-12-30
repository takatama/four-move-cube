let silent = false;
try {
  silent = localStorage.getItem("four.muted") === "1";
} catch {}
export const muted = () => silent;
export function setMuted(value) {
  silent = value;
  try {
    localStorage.setItem("four.muted", value ? "1" : "0");
  } catch {}
}
