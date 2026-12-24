/** Runs before the page paints, so a dark-mode visitor never sees a white flash. */
export const themeScript = `(function(){try{var t=localStorage.getItem("theme")}catch(e){}
if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")})()`;
