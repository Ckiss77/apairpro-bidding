import { mountSalesAgentWidget } from "https://djay-widget-cdn.pages.dev/sales-agent/v1/index.js";

function mountSupportChat() {
  const launcher = mountSalesAgentWidget({
    deploymentKey: "djay_ai_Nwb9WyUvOehlwxzFw5EEAjybUsUXifAYQGgk12yWP3g",
    apiBaseUrl: "https://djaybot.djai.academy",
  });

  // Keep DJAY's button, accessibility labels and open/close handling.
  // The launcher rebuilds its contents when the workspace configuration refreshes.
  const root = launcher?.shadowRoot;
  if (!root?.adoptedStyleSheets) return;

  const theme = new CSSStyleSheet();
  theme.replaceSync(`
    .buttons button:not(.voice) {
      background: #1b8cc4;
      color: #ffffff;
      box-shadow: 0 4px 18px #14293544;
      font-size: 0;
      display: grid;
      place-items: center;
    }
    .buttons button:not(.voice)::before {
      content: "";
      width: 30px;
      height: 30px;
      background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' fill='none' stroke='%23ffffff' stroke-width='2.5' stroke-linejoin='round' stroke-linecap='round'%3E%3Cpath d='M10 5h12a7 7 0 0 1 7 7v5a7 7 0 0 1-7 7h-8l-7 5v-6a7 7 0 0 1-4-6v-5a7 7 0 0 1 7-7Z'/%3E%3Cpath d='M10 14.5h.1m5.9 0h.1m5.9 0h.1' stroke-width='3.4'/%3E%3C/svg%3E") center / contain no-repeat;
    }
    .buttons button:not(.voice):hover { background: #0ea5e9; }
    .buttons button:focus-visible { outline: 3px solid #0e6a96; outline-offset: 3px; }
    @media (max-width: 600px) {
      .buttons button:not(.voice) { width: 50px; height: 50px; }
    }
  `);
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, theme];
}

mountSupportChat();
// DJAY removes its widget on pagehide, including back/forward cache navigation.
window.addEventListener("pageshow", event => {
  if (event.persisted) mountSupportChat();
});
