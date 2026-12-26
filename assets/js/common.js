// Shared UI helpers.
const toggle = document.querySelector(".menu-toggle");
const nav = document.getElementById("site-nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
}

// Show "My case" in the nav only when this browser holds a case.
try {
  const has = Object.keys(JSON.parse(localStorage.getItem("crossing.cases.v1") || "{}")).length > 0;
  document.querySelectorAll("[data-if-case]").forEach((el) => el.classList.toggle("hidden", !has));
} catch { /* storage unavailable */ }

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const regionName = (() => {
  let dn = null;
  try { dn = new Intl.DisplayNames(["en"], { type: "region" }); } catch { /* old browser */ }
  return (code) => {
    if (code === "XK") return "Kosovo";
    try { return (dn && dn.of(code)) || String(code); } catch { return String(code ?? ""); }
  };
})();

export function fmtDate(iso) {
  try { return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); } catch { return iso; }
}
