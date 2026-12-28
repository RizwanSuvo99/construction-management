"use client";

/* Sets the saved theme and language on <html> before the first paint, so neither flashes. */
const SCRIPT = `try{var e=document.documentElement,s=localStorage,m=s.getItem("nirman-ledger:theme");if(m==="dark"||(m!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))e.classList.add("dark");if(s.getItem("nirman-ledger:language")==="bn")e.lang="bn"}catch(_){}`;

export function PreferencesScript() {
  // React warns about running scripts it renders in the browser, where this one has already run.
  return <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
