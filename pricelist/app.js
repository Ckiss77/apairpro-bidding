/* AP AIRPRO wall-type price list.
   The promotion button prefers a live URL from config.promotionApiUrl.
   If that request fails or returns no usable link, it falls back to
   config.promotionUrl. Leave promotionUrl as "" until a static link is ready.
   PROMOTION_URL is used only when config.json cannot be loaded. */
const PROMOTION_URL = "";
const PROMO_API_TIMEOUT_MS = 5000;
const FALLBACK_API_BASE = "https://promo-link.apps.grok.bot";
const VISITOR_PAGE = "pricelist";
const VISITOR_SESSION_KEY = "ap_pricelist_visited";
const VISITOR_API_TIMEOUT_MS = 5000;

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

const PRESETS = [
  { id: "le10", label: "ไม่เกิน ฿10,000", min: "", max: "10000" },
  { id: "10-15", label: "฿10,000–15,000", min: "10000", max: "15000" },
  { id: "15-25", label: "฿15,000–25,000", min: "15000", max: "25000" },
  { id: "ge25", label: "฿25,000 ขึ้นไป", min: "25000", max: "" }
];

const DEFAULT_SORT = "brand-az";

const SORTS = {
  "brand-az": "ยี่ห้อ A–Z",
  "price-asc": "ราคาต่ำ → สูง",
  "price-desc": "ราคาสูง → ต่ำ",
  "btu-asc": "BTU ต่ำ → สูง",
  "seer-desc": "SEER สูง → ต่ำ"
};

const state = {
  q: "",
  brand: "all",
  airtype: "all",
  btu: "all",
  star: "all",
  model: "all",
  priceMin: "",
  priceMax: "",
  sort: DEFAULT_SORT
};

let items = [];
let promotionUrl = "";
let lastFocus = null;

const $ = (id) => document.getElementById(id);

const ICON_DOC = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M6 2.5h8.2L20 8.2V20a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 5 20V4A1.5 1.5 0 0 1 6.5 2.5H6zm7.2 1.6V9H18.2L13.2 4.1zM8 12.2h8v1.4H8v-1.4zm0 3.4h8V17H8v-1.4z"/></svg>';

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

function norm(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFC")
    .replace(/[฿,]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatInt(value) {
  return Math.round(Number(value)).toLocaleString("en-US");
}

function formatUpdated(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { date: "—", time: "" };
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type).value;
  const buddhistYear = Number(get("year")) + 543;
  return {
    date: `${Number(get("day"))} ${MONTHS[Number(get("month")) - 1]} ${buddhistYear}`,
    time: `${get("hour")}:${get("minute")} น.`
  };
}

function safeUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch (err) {
    return "";
  }
  return "";
}

function isHttpUrl(url) {
  return Boolean(safeUrl(url));
}

function haystack(item) {
  const bits = [
    item.brandname,
    item.model,
    item.airtype,
    item.airtype === "Inverter" ? "อินเวอร์เตอร์" : "ฟิกซ์สปีด ธรรมดา",
    item.name
  ];
  if (item.btu > 0) {
    bits.push(String(item.btu), formatInt(item.btu), "BTU");
  } else {
    bits.push("0");
  }
  if (item.seer) bits.push(item.seer, "SEER");
  if (item.starSeer > 0) {
    bits.push(
      String(item.starSeer),
      `${item.starSeer}★`,
      `${item.starSeer} ดาว`,
      `${item.starSeer}ดาว`,
      "★".repeat(item.starSeer),
      "ดาว"
    );
  }
  if (item.price > 0) {
    bits.push(String(item.price), formatInt(item.price), `฿${formatInt(item.price)}`);
  } else {
    bits.push("สอบถามราคา");
  }
  if (String(item.cat1 || "").trim()) bits.push("แคตตาล็อก", "catalog");
  if (String(item.cat4 || "").trim()) bits.push("แคตตาล็อกเพิ่มเติม", "เอกสารเพิ่มเติม", "cat4");
  if (String(item.installationManual || "").trim()) bits.push("คู่มือติดตั้ง", "คู่มือ", "manual");
  if (String(item.compressor || "").trim()) bits.push("คอมเพรสเซอร์", "compressor");
  return norm(bits.join(" "));
}

function queryTokens(query) {
  return norm(query).split(" ").filter(Boolean);
}

function matchesPrice(item) {
  const min = state.priceMin === "" ? null : Number(state.priceMin);
  const max = state.priceMax === "" ? null : Number(state.priceMax);
  if (min == null && max == null) return true;
  if (!(item.price > 0)) return false;
  if (min != null && item.price < min) return false;
  if (max != null && item.price > max) return false;
  return true;
}

function priceRangeInvalid() {
  if (state.priceMin === "" || state.priceMax === "") return false;
  return Number(state.priceMin) > Number(state.priceMax);
}

function passes(item, ignore) {
  if (ignore !== "q" && state.q) {
    const tokens = queryTokens(state.q);
    if (!tokens.every((token) => item._hay.includes(token))) return false;
  }
  if (ignore !== "brand" && state.brand !== "all" && item.brandname !== state.brand) return false;
  if (ignore !== "airtype" && state.airtype !== "all" && item.airtype !== state.airtype) return false;
  if (ignore !== "btu" && state.btu !== "all" && item.btu !== Number(state.btu)) return false;
  if (ignore !== "star" && state.star !== "all" && item.starSeer !== Number(state.star)) return false;
  if (ignore !== "model" && state.model !== "all" && item.model !== state.model) return false;
  if (ignore !== "price" && !matchesPrice(item)) return false;
  return true;
}

function countWhere(ignore, pred) {
  let total = 0;
  for (const item of items) {
    if (passes(item, ignore) && pred(item)) total += 1;
  }
  return total;
}

function compareMissing(aMissing, bMissing) {
  if (aMissing === bMissing) return 0;
  return aMissing ? 1 : -1;
}

function sortItems(list) {
  const rows = list.slice();
  rows.sort((a, b) => {
    if (state.sort === "price-asc" || state.sort === "price-desc") {
      const missing = compareMissing(!(a.price > 0), !(b.price > 0));
      if (missing) return missing;
      const diff = state.sort === "price-asc" ? a.price - b.price : b.price - a.price;
      return diff || a._i - b._i;
    }
    if (state.sort === "btu-asc") {
      const missing = compareMissing(!(a.btu > 0), !(b.btu > 0));
      if (missing) return missing;
      return a.btu - b.btu || a._i - b._i;
    }
    if (state.sort === "seer-desc") {
      const aMissing = typeof a.seerNum !== "number";
      const bMissing = typeof b.seerNum !== "number";
      const missing = compareMissing(aMissing, bMissing);
      if (missing) return missing;
      return b.seerNum - a.seerNum || a._i - b._i;
    }
    const byBrand = a.brandname.localeCompare(b.brandname, "en", { sensitivity: "base" });
    if (byBrand) return byBrand;
    return a.name.localeCompare(b.name, "th", { sensitivity: "base" }) || a._i - b._i;
  });
  return rows;
}

function btuText(btu) {
  return btu > 0 ? `${formatInt(btu)} BTU` : "-";
}

function seerText(item) {
  return item.seer ? String(item.seer) : "-";
}

function priceHtml(price, prominent) {
  if (!(price > 0)) return `<span class="price ask">สอบถามราคา</span>`;
  return `<span class="price${prominent ? " prominent" : ""}"><span class="baht">฿</span>${formatInt(price)}</span>`;
}

function starsHtml(count) {
  const stars = Number(count) || 0;
  if (stars <= 0) return '<span class="muted">-</span>';
  const on = "★".repeat(stars);
  const off = "☆".repeat(Math.max(0, 5 - stars));
  return `<span class="stars" aria-label="${stars} ดาว"><span class="on" aria-hidden="true">${on}</span><span class="off" aria-hidden="true">${off}</span></span>`;
}

function typeBadge(airtype) {
  const kind = airtype === "Fix-Speed" ? "fix" : "inverter";
  return `<span class="badge-type ${kind}">${esc(airtype)}</span>`;
}

function modelText(item) {
  const model = String(item.model || "").trim();
  return model || "-";
}

function modelHtml(item) {
  const model = modelText(item);
  if (model === "-") return '<span class="muted">-</span>';
  return `<span class="model-name">${esc(model)}</span>`;
}

function docLinks(item) {
  const links = [];
  const add = (url, label) => {
    const href = safeUrl(url);
    if (!href) return;
    const aria = `${label}: ${item.brandname} ${item.name}`;
    links.push(
      `<a class="doc" href="${esc(href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(aria)}">${ICON_DOC}${esc(label)}</a>`
    );
  };
  add(item.cat1, "แคตตาล็อก");
  add(item.cat4, "แคตตาล็อกเพิ่มเติม");
  add(item.installationManual, "คู่มือติดตั้ง");
  add(item.compressor, "คอมเพรสเซอร์");
  if (!links.length) return '<span class="muted">-</span>';
  return `<div class="docs">${links.join("")}</div>`;
}

function renderTable(rows) {
  const body = rows.map((item) => `
    <tr class="product">
      <td><span class="brand">${esc(item.brandname)}</span></td>
      <td class="model">${modelHtml(item)}</td>
      <td class="name">${esc(item.name)}</td>
      <td>${typeBadge(item.airtype)}</td>
      <td class="num">${item.btu > 0 ? esc(btuText(item.btu)) : '<span class="muted">-</span>'}</td>
      <td class="num">${item.seer ? esc(item.seer) : '<span class="muted">-</span>'}</td>
      <td class="center">${starsHtml(item.starSeer)}</td>
      <td class="num">${priceHtml(item.price)}</td>
      <td>${docLinks(item)}</td>
    </tr>
  `).join("");

  $("table-wrap").innerHTML = `
    <table>
      <caption class="sr">ตารางราคาแอร์ติดผนัง AP AIRPRO</caption>
      <colgroup>
        <col style="width:11%">
        <col style="width:16%">
        <col style="width:20%">
        <col style="width:10%">
        <col style="width:9%">
        <col style="width:6%">
        <col style="width:8%">
        <col style="width:9%">
        <col style="width:11%">
      </colgroup>
      <thead>
        <tr>
          <th scope="col">ยี่ห้อ</th>
          <th scope="col">รุ่น</th>
          <th scope="col" class="sku">รหัสสินค้า / รายละเอียด</th>
          <th scope="col">ระบบ</th>
          <th scope="col" class="num">BTU</th>
          <th scope="col" class="num">SEER</th>
          <th scope="col" class="center">ฉลาก ★</th>
          <th scope="col" class="num">ราคา</th>
          <th scope="col">เอกสาร</th>
        </tr>
      </thead>
      <tbody>${body}</tbody>
    </table>
  `;
}

function renderCards(rows) {
  $("cards").innerHTML = rows.map((item) => {
    const kind = item.airtype === "Fix-Speed" ? "fix" : "inverter";
    const seer = item.seer ? `SEER ${esc(item.seer)}` : "SEER -";
    return `
      <article class="card product ${kind}">
        <div class="card-top">
          <span class="brand">${esc(item.brandname)}</span>
          ${typeBadge(item.airtype)}
        </div>
        <p class="card-model">
          <span class="card-model-label">รุ่น</span>
          <span class="card-model-name">${esc(modelText(item))}</span>
        </p>
        <h3>${esc(item.name)}</h3>
        ${priceHtml(item.price, true)}
        <ul class="chips">
          <li class="chip">${esc(btuText(item.btu))}</li>
          <li class="chip">${seer}</li>
          <li class="chip star-chip">${starsHtml(item.starSeer)}</li>
        </ul>
        ${docLinks(item)}
      </article>
    `;
  }).join("");
}

function pill(filter, value, label, pressed) {
  return `<button type="button" class="pill" data-filter="${esc(filter)}" data-value="${esc(value)}" aria-pressed="${pressed ? "true" : "false"}">${label}</button>`;
}

function optionLabel(name, count) {
  return `${name} (${formatInt(count)})`;
}

function fillSelect(select, options, current) {
  const value = String(current);
  select.innerHTML = options.map((opt) => {
    const selected = String(opt.value) === value ? " selected" : "";
    return `<option value="${esc(opt.value)}"${selected}>${esc(opt.label)}</option>`;
  }).join("");
  select.value = value;
  const selected = options.find((opt) => String(opt.value) === value);
  select.title = selected ? selected.label : "";
}

function buildFilters() {
  $("preset-pills").innerHTML = PRESETS
    .map((preset) => pill("preset", preset.id, esc(preset.label), false))
    .join("");
}

function updateFilterStates() {
  const brands = [...new Set(items.map((item) => item.brandname))]
    .sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
  const btus = [...new Set(items.map((item) => item.btu).filter((btu) => btu > 0))].sort((a, b) => a - b);

  fillSelect($("filter-type"), [
    ["all", "ทั้งหมด"],
    ["Inverter", "Inverter"],
    ["Fix-Speed", "Fix-Speed"]
  ].map(([value, label]) => ({
    value,
    label: optionLabel(label, value === "all"
      ? countWhere("airtype", () => true)
      : countWhere("airtype", (item) => item.airtype === value))
  })), state.airtype);

  fillSelect($("filter-star"), [
    ["all", "ทั้งหมด"],
    ["1", "1★"],
    ["2", "2★"],
    ["3", "3★"],
    ["4", "4★"],
    ["5", "5★"]
  ].map(([value, label]) => ({
    value,
    label: optionLabel(label, value === "all"
      ? countWhere("star", () => true)
      : countWhere("star", (item) => item.starSeer === Number(value)))
  })), state.star);

  fillSelect($("filter-brand"), [
    { value: "all", label: optionLabel("ทุกยี่ห้อ", countWhere("brand", () => true)) }
  ].concat(brands.map((brand) => ({
    value: brand,
    label: optionLabel(brand, countWhere("brand", (item) => item.brandname === brand))
  }))), state.brand);

  fillSelect($("filter-btu"), [
    { value: "all", label: optionLabel("ทุกขนาด", countWhere("btu", () => true)) }
  ].concat(btus.map((btu) => ({
    value: String(btu),
    label: optionLabel(`${formatInt(btu)} BTU`, countWhere("btu", (item) => item.btu === btu))
  }))), state.btu);

  const models = [...new Set(items.map((item) => String(item.model || "").trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
  fillSelect($("filter-model"), [
    { value: "all", label: optionLabel("ทุกรุ่น", countWhere("model", () => true)) }
  ].concat(models.flatMap((model) => {
    const count = countWhere("model", (item) => item.model === model);
    if (count === 0 && model !== state.model) return [];
    return [{ value: model, label: optionLabel(model, count) }];
  })), state.model);

  const activePreset = PRESETS.find((preset) => preset.min === state.priceMin && preset.max === state.priceMax);
  document.querySelectorAll("#preset-pills .pill").forEach((button) => {
    button.setAttribute("aria-pressed", activePreset && button.dataset.value === activePreset.id ? "true" : "false");
  });

  const hint = $("price-hint");
  if (priceRangeInvalid()) {
    hint.hidden = false;
    hint.textContent = "ราคาต่ำสุดสูงกว่าราคาสูงสุด";
  } else {
    hint.hidden = true;
    hint.textContent = "";
  }
}

function isDirty() {
  return Boolean(
    state.q ||
    state.brand !== "all" ||
    state.airtype !== "all" ||
    state.btu !== "all" ||
    state.star !== "all" ||
    state.model !== "all" ||
    state.priceMin ||
    state.priceMax ||
    state.sort !== DEFAULT_SORT
  );
}

function activeFilterCount() {
  let count = 0;
  if (state.brand !== "all") count += 1;
  if (state.airtype !== "all") count += 1;
  if (state.btu !== "all") count += 1;
  if (state.star !== "all") count += 1;
  if (state.model !== "all") count += 1;
  if (state.priceMin || state.priceMax) count += 1;
  return count;
}

function updateToolbar(shown) {
  $("result-count").innerHTML = `แสดง <strong>${formatInt(shown)}</strong> จาก ${formatInt(items.length)} รุ่น`;
  $("clear-filters").disabled = !isDirty();
  const badge = $("filter-badge");
  const filters = activeFilterCount();
  badge.hidden = filters === 0;
  badge.textContent = String(filters);

  const bits = [];
  if (state.q) bits.push(`ค้นหา “${state.q.trim()}”`);
  if (state.brand !== "all") bits.push(state.brand);
  if (state.airtype !== "all") bits.push(state.airtype);
  if (state.btu !== "all") bits.push(`${formatInt(state.btu)} BTU`);
  if (state.star !== "all") bits.push(`${state.star}★`);
  if (state.model !== "all") bits.push(state.model);
  if (state.priceMin || state.priceMax) {
    const min = state.priceMin ? `฿${formatInt(state.priceMin)}` : "ไม่จำกัด";
    const max = state.priceMax ? `฿${formatInt(state.priceMax)}` : "ไม่จำกัด";
    bits.push(`${min}–${max}`);
  }
  const summary = $("active-summary");
  if (bits.length) {
    summary.hidden = false;
    summary.textContent = `กำลังกรอง: ${bits.join(" · ")}`;
  } else {
    summary.hidden = true;
    summary.textContent = "";
  }
}

function apply() {
  const matched = sortItems(items.filter((item) => passes(item, null)));
  const empty = $("empty");
  if (!matched.length) {
    empty.hidden = false;
    $("table-wrap").innerHTML = "";
    $("cards").innerHTML = "";
  } else {
    empty.hidden = true;
    renderTable(matched);
    renderCards(matched);
  }
  updateFilterStates();
  updateToolbar(matched.length);
  $("results").setAttribute("aria-busy", "false");
}

function clearAll() {
  state.q = "";
  state.brand = "all";
  state.airtype = "all";
  state.btu = "all";
  state.star = "all";
  state.model = "all";
  state.priceMin = "";
  state.priceMax = "";
  state.sort = DEFAULT_SORT;
  $("q").value = "";
  $("price-min").value = "";
  $("price-max").value = "";
  $("sort").value = DEFAULT_SORT;
  apply();
}

function onFilterClick(event) {
  const button = event.target.closest("button[data-filter]");
  if (!button) return;
  const filter = button.dataset.filter;
  const value = button.dataset.value;

  if (filter === "preset") {
    const preset = PRESETS.find((item) => item.id === value);
    if (!preset) return;
    const already = state.priceMin === preset.min && state.priceMax === preset.max;
    state.priceMin = already ? "" : preset.min;
    state.priceMax = already ? "" : preset.max;
    $("price-min").value = state.priceMin;
    $("price-max").value = state.priceMax;
  }
  apply();
}

function onPriceInput(which, raw) {
  const cleaned = String(raw).replace(/[^\d]/g, "");
  if (which === "min") {
    state.priceMin = cleaned;
    $("price-min").value = cleaned;
  } else {
    state.priceMax = cleaned;
    $("price-max").value = cleaned;
  }
  apply();
}

function renderStats(updatedAt) {
  const brands = new Set(items.map((item) => item.brandname));
  $("stat-models").textContent = formatInt(items.length);
  $("stat-brands").textContent = formatInt(brands.size);
  $("stat-inverter").textContent = formatInt(items.filter((item) => item.airtype === "Inverter").length);
  $("stat-fix").textContent = formatInt(items.filter((item) => item.airtype === "Fix-Speed").length);
  const when = formatUpdated(updatedAt);
  $("stat-updated").innerHTML = `${esc(when.date)}<span class="stat-time">${esc(when.time)}</span>`;
  $("footer-updated").textContent = when.time
    ? `อัปเดตล่าสุด ${when.date} เวลา ${when.time}`
    : "";
}

function showLoadError() {
  $("results").setAttribute("aria-busy", "false");
  $("results").querySelector(".loading").hidden = true;
  const note = document.createElement("p");
  note.className = "error";
  note.textContent = "ไม่สามารถโหลดรายการราคาได้ในขณะนี้ กรุณารีเฟรชหน้าอีกครั้ง";
  $("results").prepend(note);
}

async function loadConfig() {
  try {
    const response = await fetch("./config.json", { cache: "no-store" });
    if (!response.ok) throw new Error("config");
    const data = await response.json();
    return {
      promotionUrl: typeof data.promotionUrl === "string" ? data.promotionUrl.trim() : "",
      promotionApiUrl: typeof data.promotionApiUrl === "string" ? data.promotionApiUrl.trim() : "",
      promotionAdminUrl: typeof data.promotionAdminUrl === "string" ? data.promotionAdminUrl.trim() : ""
    };
  } catch (err) {
    return {
      promotionUrl: String(PROMOTION_URL || "").trim(),
      promotionApiUrl: "",
      promotionAdminUrl: ""
    };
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

function resolveApiBase(config) {
  return originFromUrl(config && config.promotionAdminUrl)
    || originFromUrl(config && config.promotionApiUrl)
    || FALLBACK_API_BASE;
}

function parseVisitorCount(data) {
  if (!data || typeof data !== "object") return null;
  const count = data.count;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0) return null;
  return count;
}

function hasVisitedThisSession() {
  try {
    return sessionStorage.getItem(VISITOR_SESSION_KEY) === "1";
  } catch (err) {
    return false;
  }
}

function markVisitedThisSession() {
  try {
    sessionStorage.setItem(VISITOR_SESSION_KEY, "1");
  } catch (err) {
    /* sessionStorage may be unavailable; keep going without persistence */
  }
}

function showVisitorCount(count) {
  const el = $("visitor-count");
  if (!el) return;
  el.textContent = `ผู้เข้าชม ${formatInt(count)}`;
  el.hidden = false;
}

async function fetchVisitorCount(apiBase, alreadyCounted) {
  const endpoint = alreadyCounted
    ? `${apiBase}/api/visitors?page=${encodeURIComponent(VISITOR_PAGE)}`
    : `${apiBase}/api/visitors/hit`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), VISITOR_API_TIMEOUT_MS);
  try {
    const response = await fetch(endpoint, alreadyCounted
      ? { cache: "no-store", signal: controller.signal }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ page: VISITOR_PAGE }),
          cache: "no-store",
          signal: controller.signal
        });
    if (!response.ok) return null;
    const data = await response.json();
    return parseVisitorCount(data);
  } catch (err) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadVisitorCount() {
  const el = $("visitor-count");
  if (el) {
    el.hidden = true;
    el.textContent = "";
  }
  try {
    const config = await loadConfig();
    const apiBase = resolveApiBase(config);
    const alreadyCounted = hasVisitedThisSession();
    const count = await fetchVisitorCount(apiBase, alreadyCounted);
    if (count == null) return;
    if (!alreadyCounted) markVisitedThisSession();
    showVisitorCount(count);
  } catch (err) {
    /* Keep the counter hidden if the API or storage is unavailable. */
  }
}

async function fetchPromotionFromApi(apiUrl) {
  const endpoint = safeUrl(apiUrl);
  if (!endpoint) return "";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROMO_API_TIMEOUT_MS);
  try {
    const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
    if (response.status !== 200) return "";
    const data = await response.json();
    const url = data && typeof data.promotionUrl === "string" ? data.promotionUrl.trim() : "";
    return isHttpUrl(url) ? safeUrl(url) : "";
  } catch (err) {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

async function resolvePromotionUrl() {
  const config = await loadConfig();
  if (config.promotionApiUrl) {
    const liveUrl = await fetchPromotionFromApi(config.promotionApiUrl);
    if (liveUrl) return liveUrl;
  }
  return config.promotionUrl;
}

async function loadProducts() {
  const response = await fetch("./products.json", { cache: "no-cache" });
  if (!response.ok) throw new Error("products");
  const data = await response.json();
  if (!data || !Array.isArray(data.items)) throw new Error("shape");
  return data;
}

function openPromotion(event) {
  if (event) event.preventDefault();
  if (isHttpUrl(promotionUrl)) {
    const link = document.createElement("a");
    link.href = promotionUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
    return;
  }
  const modal = $("promo-modal");
  lastFocus = document.activeElement;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  $("promo-modal").querySelector(".modal-card").focus();
}

function closePromotion() {
  $("promo-modal").hidden = true;
  document.body.classList.remove("modal-open");
  if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
}

function bind() {
  $("q").addEventListener("input", () => {
    state.q = $("q").value;
    apply();
  });
  $("price-min").addEventListener("input", () => onPriceInput("min", $("price-min").value));
  $("price-max").addEventListener("input", () => onPriceInput("max", $("price-max").value));
  $("sort").addEventListener("change", () => {
    state.sort = $("sort").value;
    apply();
  });
  $("filter-type").addEventListener("change", () => {
    state.airtype = $("filter-type").value;
    apply();
  });
  $("filter-star").addEventListener("change", () => {
    state.star = $("filter-star").value;
    apply();
  });
  $("filter-brand").addEventListener("change", () => {
    state.brand = $("filter-brand").value;
    apply();
  });
  $("filter-btu").addEventListener("change", () => {
    state.btu = $("filter-btu").value;
    apply();
  });
  $("filter-model").addEventListener("change", () => {
    state.model = $("filter-model").value;
    apply();
  });
  $("filter-panel").addEventListener("click", onFilterClick);
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-action='clear']")) clearAll();
    if (event.target.closest(".js-promo")) openPromotion(event);
  });

  const toggle = $("filter-toggle");
  const panel = $("filter-panel");
  toggle.addEventListener("click", () => {
    const open = !panel.classList.contains("is-open");
    panel.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });

  $("promo-close").addEventListener("click", closePromotion);
  $("promo-modal").addEventListener("click", (event) => {
    if (event.target === $("promo-modal")) closePromotion();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("promo-modal").hidden) closePromotion();
  });

  const syncNav = () => {
    const nav = document.querySelector(".nav");
    if (nav) document.documentElement.style.setProperty("--nav-offset", `${nav.offsetHeight}px`);
  };
  syncNav();
  window.addEventListener("resize", syncNav);
}

async function init() {
  bind();
  loadVisitorCount();
  promotionUrl = await resolvePromotionUrl();
  let data;
  try {
    data = await loadProducts();
  } catch (err) {
    showLoadError();
    return;
  }
  items = data.items.map((item, index) => ({ ...item, _i: index, _hay: haystack(item) }));
  renderStats(data.updatedAt);
  buildFilters();
  const loading = $("results").querySelector(".loading");
  if (loading) loading.remove();
  apply();
}

init();
