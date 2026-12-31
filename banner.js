import { CHANGELOG } from "./changelog.js";
import { STORAGE_KEY } from "./fantomonLibrary.js";

const BANNER_STORAGE_KEY = "fantomon-calc-changelog-v1";
const BANNER_SESSION_KEY = "fantomon-calc-changelog-shown";
const MAX_IMPRESSIONS = 3;
const MAX_AGE_DAYS = 30;

function readRecord() {
  try {
    const raw = localStorage.getItem(BANNER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      version: typeof parsed.version === "string" ? parsed.version : null,
      dismissed: parsed.dismissed === true,
      impressions: Number.isInteger(parsed.impressions) && parsed.impressions >= 0
        ? parsed.impressions
        : 0,
    };
  } catch (_) {
    return null;
  }
}

function writeRecord(record) {
  try {
    localStorage.setItem(BANNER_STORAGE_KEY, JSON.stringify(record));
  } catch (_) {}
}

function hasExistingSettings() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch (_) {
    return false;
  }
}

function sessionAlreadyShown(version) {
  try {
    return sessionStorage.getItem(BANNER_SESSION_KEY) === version;
  } catch (_) {
    return false;
  }
}

function markSessionShown(version) {
  try {
    sessionStorage.setItem(BANNER_SESSION_KEY, version);
  } catch (_) {}
}

function parseDate(dateString) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString || "");
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function isRecent(dateString) {
  const release = parseDate(dateString);
  if (!release) return true;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const ageDays = Math.floor((today - release) / 86400000);
  return ageDays <= MAX_AGE_DAYS;
}

function formatDate(dateString) {
  const date = parseDate(dateString);
  if (!date) return dateString || "";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function trackBannerClick() {
  if (typeof window.goatcounter?.count !== "function") return;
  try {
    window.goatcounter.count({
      path: "/event/changelog-banner-click",
      title: "Changelog banner clicked",
      event: true,
    });
  } catch (_) {}
}

function buildBanner(entry, onDismiss) {
  const banner = document.createElement("aside");
  banner.className = "update-banner";
  banner.setAttribute("aria-label", "Update notification");

  const main = document.createElement("div");
  main.className = "update-banner-main";

  const eyebrow = document.createElement("div");
  eyebrow.className = "update-banner-eyebrow";
  eyebrow.textContent = `New version · ${formatDate(entry.date)}`;

  const title = document.createElement("div");
  title.className = "update-banner-title";
  title.textContent = entry.title;

  const highlights = document.createElement("ul");
  highlights.className = "update-banner-highlights";
  for (const highlight of (entry.highlights || []).slice(0, 3)) {
    const item = document.createElement("li");
    item.textContent = highlight;
    highlights.appendChild(item);
  }

  const actions = document.createElement("div");
  actions.className = "update-banner-actions";

  const link = document.createElement("a");
  link.className = "update-banner-link";
  link.href = `./changelog.html#${entry.id}`;
  link.textContent = "View changelog →";
  link.addEventListener("click", () => {
    onDismiss();
    trackBannerClick();
  });
  actions.appendChild(link);

  main.append(eyebrow, title, highlights, actions);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "update-banner-close";
  closeBtn.setAttribute("aria-label", "Dismiss update notification");
  closeBtn.title = "Dismiss";
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => {
    onDismiss();
    banner.remove();
  });

  banner.append(main, closeBtn);
  return banner;
}

const wrap = document.querySelector(".wrap");
const latest = CHANGELOG?.[0];
if (wrap && latest?.id) {
  let record = readRecord();

  if (!record) {
    if (!hasExistingSettings()) {
      // First visit: silently mark this version as already seen.
      writeRecord({ version: latest.id, dismissed: true, impressions: 0 });
      record = null;
    } else {
      record = { version: latest.id, dismissed: false, impressions: 0 };
    }
  } else if (record.version !== latest.id) {
    record = { version: latest.id, dismissed: false, impressions: 0 };
  }

  if (
    record &&
    !record.dismissed &&
    record.impressions < MAX_IMPRESSIONS &&
    isRecent(latest.date) &&
    !sessionAlreadyShown(latest.id)
  ) {
    record.impressions += 1;
    writeRecord(record);
    markSessionShown(latest.id);

    const banner = buildBanner(latest, () => {
      record.dismissed = true;
      writeRecord(record);
    });
    const header = wrap.querySelector(".page-head");
    wrap.insertBefore(banner, header ? header.nextSibling : wrap.firstChild);
  } else if (record) {
    writeRecord(record);
  }
}
