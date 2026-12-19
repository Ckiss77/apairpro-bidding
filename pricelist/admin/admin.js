/* AP AIRPRO promotion-button admin.
   Talks to the promo API origin derived from ../config.json.
   The API host is never rendered in the page UI. */
const FALLBACK_API_BASE = "https://promo-link.apps.grok.bot";
const TOKEN_KEY = "ap_promo_admin_token";
const PIN_MIN = 4;
const PIN_MAX = 32;

const MSG = {
  pinInvalid: "รหัส PIN ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง",
  pinRateLimited: "ลองผิดหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่",
  connect: "ไม่สามารถเชื่อมต่อระบบหลังบ้านได้ในขณะนี้ กรุณาตรวจสอบว่าระบบเปิดสิทธิ์เป็นสาธารณะ (Public) แล้ว",
  pinRequired: "กรุณากรอกรหัส PIN",
  urlInvalid: "กรุณากรอกลิงก์ที่ขึ้นต้นด้วย http:// หรือ https://",
  urlMissing: "ยังไม่มีลิงก์ให้เปิด กรุณากรอกหรือบันทึกลิงก์ก่อน",
  promoSaved: "บันทึกลิงก์เรียบร้อยแล้ว",
  pinChanged: "เปลี่ยนรหัส PIN เรียบร้อยแล้ว",
  pinMismatch: "รหัส PIN ใหม่และช่องยืนยันไม่ตรงกัน",
  pinLength: "รหัส PIN ใหม่ต้องมี 4–32 ตัวอักษร",
  pinCurrentRequired: "กรุณากรอกรหัส PIN ปัจจุบัน",
  unsetUrl: "ยังไม่ได้ตั้งค่าลิงก์โปรโมชั่น",
  sessionExpired: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง"
};

const $ = (id) => document.getElementById(id);

let apiBase = FALLBACK_API_BASE;
let savedPromotionUrl = "";
let busy = false;

function getToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || "";
  } catch (err) {
    return "";
  }
}

function setToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch (err) {
    /* sessionStorage may be unavailable; keep going without persistence */
  }
}

function originFromUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.origin;
  } catch (err) {
    return "";
  }
  return "";
}

function safeHttpUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch (err) {
    return "";
  }
  return "";
}

function formatUpdatedAt(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(date);
}

function showBanner(id, message) {
  const el = $(id);
  if (!el) return;
  if (!message) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = message;
}

function setBusy(isBusy) {
  busy = isBusy;
  ["login-btn", "save-promo-btn", "test-promo-btn", "change-pin-btn", "logout-btn"].forEach((id) => {
    const el = $(id);
    if (el) el.disabled = isBusy;
  });
}

async function resolveApiBase() {
  try {
    const response = await fetch("../config.json", { cache: "no-store" });
    if (!response.ok) return FALLBACK_API_BASE;
    const data = await response.json();
    const candidates = [
      data && data.promoApiUrl,
      data && data.promotionApiUrl,
      data && data.promotionAdminUrl
    ];
    for (const candidate of candidates) {
      const origin = originFromUrl(candidate);
      if (origin) return origin;
    }
  } catch (err) {
    /* fall through to the hardcoded API origin */
  }
  return FALLBACK_API_BASE;
}

async function readJson(response) {
  const contentType = String(response.headers.get("content-type") || "").toLowerCase();
  const text = await response.text();
  if (!text) return { ok: false, data: null, parseError: true };
  if (contentType && !contentType.includes("json") && !text.trim().startsWith("{") && !text.trim().startsWith("[")) {
    return { ok: false, data: null, parseError: true };
  }
  try {
    return { ok: true, data: JSON.parse(text), parseError: false };
  } catch (err) {
    return { ok: false, data: null, parseError: true };
  }
}

async function apiFetch(path, options = {}) {
  const headers = Object.assign({}, options.headers || {});
  if (options.auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      method: options.method || "GET",
      headers,
      body: options.body,
      cache: "no-store"
    });
  } catch (err) {
    const error = new Error("network");
    error.kind = "connect";
    throw error;
  }

  const parsed = await readJson(response);
  if (parsed.parseError) {
    const error = new Error("non-json");
    error.kind = "connect";
    error.status = response.status;
    throw error;
  }

  return { response, data: parsed.data };
}

function showLock(errorMessage) {
  $("boot-status").hidden = true;
  $("editor-view").hidden = true;
  $("lock-view").hidden = false;
  $("logout-btn").hidden = true;
  showBanner("login-error", errorMessage || "");
  const pin = $("pin-input");
  if (pin) {
    pin.value = "";
    pin.focus();
  }
}

function showEditor() {
  $("boot-status").hidden = true;
  $("lock-view").hidden = true;
  $("editor-view").hidden = false;
  $("logout-btn").hidden = false;
  showBanner("login-error", "");
}

function renderPromo(promotionUrl, updatedAt) {
  savedPromotionUrl = safeHttpUrl(promotionUrl);
  $("current-url").textContent = savedPromotionUrl || MSG.unsetUrl;
  $("updated-at").textContent = formatUpdatedAt(updatedAt);
  if (savedPromotionUrl && !$("promo-url").value.trim()) {
    $("promo-url").value = savedPromotionUrl;
  }
}

async function loadPromo() {
  const { response, data } = await apiFetch("/api/promo");
  if (!response.ok || !data || typeof data !== "object") {
    const error = new Error("promo");
    error.kind = "connect";
    throw error;
  }
  renderPromo(data.promotionUrl, data.updatedAt);
}

async function restoreSession() {
  const token = getToken();
  if (!token) {
    showLock();
    return;
  }

  try {
    const { response, data } = await apiFetch("/api/session", { auth: true });
    if (response.ok && data && data.authenticated === true) {
      showEditor();
      try {
        await loadPromo();
      } catch (err) {
        showBanner("promo-error", MSG.connect);
      }
      return;
    }
    setToken("");
    showLock();
  } catch (err) {
    showLock(MSG.connect);
  }
}

async function onLogin(event) {
  event.preventDefault();
  if (busy) return;

  const pin = $("pin-input").value;
  showBanner("login-error", "");
  if (!pin) {
    showBanner("login-error", MSG.pinRequired);
    $("pin-input").focus();
    return;
  }

  setBusy(true);
  try {
    const { response, data } = await apiFetch("/api/login", {
      method: "POST",
      body: JSON.stringify({ pin })
    });

    if (response.status === 401) {
      showBanner("login-error", MSG.pinInvalid);
      $("pin-input").select();
      return;
    }
    if (response.status === 429) {
      showBanner("login-error", MSG.pinRateLimited);
      return;
    }
    if (!response.ok || !data || data.ok !== true || typeof data.token !== "string" || !data.token) {
      showBanner("login-error", MSG.connect);
      return;
    }

    setToken(data.token);
    $("pin-input").value = "";
    showEditor();
    try {
      await loadPromo();
    } catch (err) {
      showBanner("promo-error", MSG.connect);
    }
  } catch (err) {
    showBanner("login-error", MSG.connect);
  } finally {
    setBusy(false);
  }
}

function currentDraftUrl() {
  return $("promo-url").value.trim();
}

async function onSavePromo(event) {
  event.preventDefault();
  if (busy) return;

  showBanner("promo-error", "");
  showBanner("promo-success", "");

  const promotionUrl = safeHttpUrl(currentDraftUrl());
  if (!promotionUrl) {
    showBanner("promo-error", MSG.urlInvalid);
    $("promo-url").focus();
    return;
  }

  setBusy(true);
  try {
    const { response, data } = await apiFetch("/api/promo", {
      method: "PUT",
      auth: true,
      body: JSON.stringify({ promotionUrl })
    });

    if (response.status === 401) {
      setToken("");
      showLock(MSG.sessionExpired);
      return;
    }
    if (!response.ok || !data || data.ok !== true) {
      showBanner("promo-error", MSG.connect);
      return;
    }

    renderPromo(data.promotionUrl || promotionUrl, data.updatedAt || new Date().toISOString());
    $("promo-url").value = safeHttpUrl(data.promotionUrl || promotionUrl);
    showBanner("promo-success", MSG.promoSaved);
  } catch (err) {
    showBanner("promo-error", MSG.connect);
  } finally {
    setBusy(false);
  }
}

function onTestPromo() {
  showBanner("promo-error", "");
  const draft = currentDraftUrl();
  const target = safeHttpUrl(draft) || savedPromotionUrl;
  if (!target) {
    showBanner("promo-error", draft ? MSG.urlInvalid : MSG.urlMissing);
    return;
  }
  const link = document.createElement("a");
  link.href = target;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.click();
}

function onTogglePin() {
  const toggle = $("pin-toggle");
  const panel = $("pin-panel");
  const open = toggle.getAttribute("aria-expanded") !== "true";
  toggle.setAttribute("aria-expanded", open ? "true" : "false");
  panel.hidden = !open;
}

async function onChangePin(event) {
  event.preventDefault();
  if (busy) return;

  showBanner("pin-error", "");
  showBanner("pin-success", "");

  const currentPin = $("current-pin").value;
  const newPin = $("new-pin").value;
  const confirmPin = $("confirm-pin").value;

  if (!currentPin) {
    showBanner("pin-error", MSG.pinCurrentRequired);
    $("current-pin").focus();
    return;
  }
  if (newPin.length < PIN_MIN || newPin.length > PIN_MAX) {
    showBanner("pin-error", MSG.pinLength);
    $("new-pin").focus();
    return;
  }
  if (newPin !== confirmPin) {
    showBanner("pin-error", MSG.pinMismatch);
    $("confirm-pin").focus();
    return;
  }

  setBusy(true);
  try {
    const { response, data } = await apiFetch("/api/change-pin", {
      method: "POST",
      auth: true,
      body: JSON.stringify({ currentPin, newPin })
    });

    if (response.status === 401) {
      showBanner("pin-error", MSG.pinInvalid);
      return;
    }
    if (response.status === 429) {
      showBanner("pin-error", MSG.pinRateLimited);
      return;
    }
    if (!response.ok || !data || data.ok !== true) {
      showBanner("pin-error", MSG.connect);
      return;
    }

    $("current-pin").value = "";
    $("new-pin").value = "";
    $("confirm-pin").value = "";
    showBanner("pin-success", MSG.pinChanged);
  } catch (err) {
    showBanner("pin-error", MSG.connect);
  } finally {
    setBusy(false);
  }
}

function onLogout() {
  setToken("");
  savedPromotionUrl = "";
  $("promo-url").value = "";
  $("current-pin").value = "";
  $("new-pin").value = "";
  $("confirm-pin").value = "";
  showBanner("promo-error", "");
  showBanner("promo-success", "");
  showBanner("pin-error", "");
  showBanner("pin-success", "");
  $("pin-toggle").setAttribute("aria-expanded", "false");
  $("pin-panel").hidden = true;
  showLock();
}

function bind() {
  $("login-form").addEventListener("submit", onLogin);
  $("promo-form").addEventListener("submit", onSavePromo);
  $("test-promo-btn").addEventListener("click", onTestPromo);
  $("pin-toggle").addEventListener("click", onTogglePin);
  $("pin-form").addEventListener("submit", onChangePin);
  $("logout-btn").addEventListener("click", onLogout);
}

async function init() {
  bind();
  apiBase = await resolveApiBase();
  await restoreSession();
}

init();
