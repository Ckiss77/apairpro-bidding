import { mountSalesAgentWidget } from "https://djay-widget-cdn.pages.dev/sales-agent/v1/index.js";

const priceList = location.pathname.startsWith('/pricelist/');
const host = document.createElement("div");
document.body.append(host);

// A modal dialog makes the rest of the page inert. Move the same chat instance
// into the active project, including when the portal redraws its contents.
const project = document.getElementById("detailPage");
if (project) {
  const placeChat = () => {
    const parent = project.open ? project : document.body;
    if (host.parentNode !== parent) parent.append(host);
  };
  new MutationObserver(placeChat).observe(project, {
    attributes: true, attributeFilter: ["open"], childList: true,
  });
  placeChat();
  host.addEventListener("keydown", event => {
    if (event.key === "Escape" && project.open) event.preventDefault();
  });
}

function mountSupportChat() {
  const launcher = mountSalesAgentWidget({
    mountTarget: host,
    deploymentKey: "djay_ai_Nwb9WyUvOehlwxzFw5EEAjybUsUXifAYQGgk12yWP3g",
    apiBaseUrl: "https://djaybot.djai.academy",
  });

  // Keep DJAY's button, accessibility labels and open/close handling.
  // The launcher rebuilds its contents when the workspace configuration refreshes.
  const root = launcher?.shadowRoot;
  if (!root?.adoptedStyleSheets) return;

  const panelTheme = new CSSStyleSheet();
  panelTheme.replaceSync(panelStyles);
  const stylePanel = () => {
    const chat = host.querySelector("[data-djay-ai-chat]")?.shadowRoot;
    if (chat && !chat.adoptedStyleSheets.includes(panelTheme)) {
      chat.adoptedStyleSheets = [...chat.adoptedStyleSheets, panelTheme];
      chat.addEventListener("click", event => {
        if (event.target.matches(".shell")) chat.querySelector(".header .icon")?.click();
      });
    }
  };
  const observer = new MutationObserver(stylePanel);
  observer.observe(host, { childList: true });
  window.addEventListener("pagehide", () => observer.disconnect(), { once: true });
  stylePanel();

  const theme = new CSSStyleSheet();
  theme.replaceSync(`
    .buttons button:not(.voice) {
      background: ${priceList ? '#1b8cc4' : '#f4b728'};
      color: #182b3b;
      box-shadow: 0 4px 18px #14293544;
      font-size: 0;
      display: grid;
      place-items: center;
    }
    .buttons button:not(.voice)::before {
      content: "";
      width: 30px;
      height: 30px;
      background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' fill='none' stroke='%23${priceList ? "ffffff" : "182b3b"}' stroke-width='2.5' stroke-linejoin='round' stroke-linecap='round'%3E%3Cpath d='M10 5h12a7 7 0 0 1 7 7v5a7 7 0 0 1-7 7h-8l-7 5v-6a7 7 0 0 1-4-6v-5a7 7 0 0 1 7-7Z'/%3E%3Cpath d='M10 14.5h.1m5.9 0h.1m5.9 0h.1' stroke-width='3.4'/%3E%3C/svg%3E") center / contain no-repeat;
    }
    .buttons button:not(.voice):hover { background: ${priceList ? "#0ea5e9" : "#ffca46"}; }
    .buttons button:focus-visible { outline: 3px solid #14766e; outline-offset: 3px; }
    @media (max-width: 600px) {
      .buttons button:not(.voice) { width: 50px; height: 50px; }
    }
  `);
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, theme];
}

// Mobile Safari resizes the visual viewport when the keyboard appears.
function fitViewport() {
  const viewport = window.visualViewport;
  host.style.setProperty("--ap-height", viewport.height + "px");
  host.style.setProperty("--ap-bottom", (window.innerHeight - viewport.height - viewport.offsetTop) + "px");
}
if (window.visualViewport) {
  visualViewport.addEventListener("resize", fitViewport);
  visualViewport.addEventListener("scroll", fitViewport);
  fitViewport();
}

const panelStyles = `
  :host {
    --djay-widget-ink: #182b3b;
    --djay-widget-forest: #182b3b;
    --djay-widget-green: #126c64;
    --djay-widget-green-hover: #09564e;
    --djay-widget-border: #dce5e8;
    font-family: "Noto Sans Thai", system-ui, sans-serif;
  }
  .panel, .panel.has-conversation, .panel.lead-expanded {
    width: min(400px, calc(100vw - 32px));
    height: min(570px, calc(var(--ap-height, 100dvh) - 40px));
    max-height: none;
    border: 0;
    border-radius: 22px;
    box-shadow: 0 12px 55px #0d223442, 0 0 0 1px #182b3b14;
  }
  .panel:not(.has-conversation):not(.lead-expanded) { height: auto; }
  .header { min-height: 68px; padding: 12px 16px; background: #182b3b; }
  .mark { width: 40px; height: 40px; background: #f4b728; color: #182b3b; font-size: 0; border-radius: 13px; }
  .mark::before { content: "AP"; font: 800 16px system-ui; }
  .title { font-size: 17px; letter-spacing: -.2px; }
  .product-label { color: #d2dfe6; }
  .header .icon { background: #ffffff14; border-radius: 50%; }
  .stream { background: #f3f6f7; gap: 12px; padding: 18px 16px; overscroll-behavior: contain; }
  .panel:not(.has-conversation):not(.lead-expanded) .stream {
    max-height: max(80px, calc(var(--ap-height, 100dvh) - 260px));
  }
  .message { font-size: 15px; line-height: 1.65; padding: 12px 15px; max-width: 93%; }
  .assistant, .human { background: white; border: 1px solid #e0e8eb; border-radius: 4px 17px 17px; }
  .customer { background: #126c64; color: white; border: 0; border-radius: 17px 4px 17px 17px; }
  .quick-reply, .response-action { border-radius: 20px; border-color: #9dc7c3; }
  .lead-area { padding: 0 16px; background: white; }
  .lead-open { color: #126c64; font-size: 14px; padding: 0; display: flex; align-items: center; gap: 6px; }
  .lead-open::after { content: "›"; font-size: 20px; }
  .lead-form { max-height: min(360px, calc(var(--ap-height, 100dvh) - 188px)); }
  .composer { padding: 10px 12px; gap: 8px; border-top: 1px solid #e4eaed; }
  .composer .attach, .composer .send { border-radius: 50%; width: 44px; height: 44px; padding: 0; min-width: 44px; }
  .composer .attach { background: #f3f6f7; border: none; color: #334f62; }
  .composer .composer-text { background: #f3f6f7; border: 1px solid #dce5e8; border-radius: 24px; font-size: 16px; padding-inline: 14px; }
  .composer .send { background: #126c64; color: white; }
  .composer .send, .composer .attach { font-size: 0; display: grid; place-items: center; }
  .composer .send::before, .composer .attach::before {
    content: "";
    width: 22px;
    height: 22px;
    background: center / contain no-repeat;
  }
  .composer .send::before {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-linejoin='round' stroke-width='2'%3E%3Cpath d='M21 3 3 10l8 3 3 8zM11 13 21 3'/%3E%3C/svg%3E");
  }
  .composer .attach::before {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23334f62' stroke-linecap='round' stroke-width='2'%3E%3Cpath d='m21 11-9 9a6 6 0 0 1-8.5-8.5l9-9a4 4 0 0 1 5.7 5.7l-9 9a2 2 0 0 1-2.8-2.8l8-8'/%3E%3C/svg%3E");
  }
  .composer .composer-text:focus-visible { box-shadow: 0 0 0 2px #126c6422; }
  @media (max-width: 600px) {
    :host { bottom: max(0px, var(--ap-bottom, 0px)); right: 0; }
    .shell:has(.panel) {
      height: var(--ap-height, 100dvh);
      align-content: end;
      background: #081a2980;
      backdrop-filter: blur(3px);
      pointer-events: auto;
    }
    .panel, .panel.has-conversation, .panel.lead-expanded {
      width: 100vw;
      height: min(78dvh, calc(var(--ap-height, 100dvh) - 12px));
      border-radius: 24px 24px 0 0;
      padding-bottom: env(safe-area-inset-bottom);
      box-shadow: 0 -10px 40px #081a2933;
    }
  }
`;

mountSupportChat();
// DJAY removes its widget on pagehide, including back/forward cache navigation.
window.addEventListener("pageshow", event => {
  if (event.persisted) mountSupportChat();
});
