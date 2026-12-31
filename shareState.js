/**
 * Compact, URL-safe codec for calculator settings.
 *
 * Layout (varints, base64url-encoded):
 *   version, flags (bits 0-2 feature flags, bits 3-4 preset, bit 5 progress)
 *   [enabled bitmask]            if flags bit 0
 *   [changed-synchro bitmask + changed values] if flags bit 1
 *   [changed-materials bitmask + changed values] if flags bit 2
 *   [progress entries]           if flags bit 5
 *   [priority permutation rank + tier counts] if flags bit 6 (custom tiers)
 *   [legacy priority permutation rank] if old custom link without bit 6
 *
 * Defaults (all pets enabled, catalog synchro, default materials, zero
 * progress, DPS tier priority) are omitted so the common link stays very short.
 */
import {
  DEFAULT_MATERIALS,
  FANTOMON_CATALOG,
  MAX_APTITUDE_PAGES,
  STAT_KEYS,
  WEIGHT_PRESETS,
} from "./fantomonLibrary.js";
import { PET_TREES } from "./petTrees.js";
import {
  clonePriorityTiers,
  flattenPriorityTiers,
  isValidPriorityTiers,
  legacyPriorityToTiers,
  priorityTiersEqual,
} from "./weights.js";
import {
  createEmptyProgress,
  normalizePetProgress,
} from "./progression.js";

export const SHARE_PARAM = "s";
export const SHARE_VERSION = 1;

const PET_IDS = FANTOMON_CATALOG.map((pet) => pet.id);
const PET_COUNT = PET_IDS.length;
const FULL_PET_MASK = (1 << PET_COUNT) - 1;
const DEFAULT_SYNCHRO = Object.fromEntries(
  FANTOMON_CATALOG.map((pet) => [pet.id, pet.synchroBonusPct])
);

const ROLES = ["dps", "tank", "sup"];
const TIERS = ["blue", "purple", "orange"];
const MATERIAL_SLOTS = ROLES.flatMap((role) => TIERS.map((tier) => [role, tier]));
const FULL_MATERIAL_MASK = (1 << MATERIAL_SLOTS.length) - 1;

const PRESET_CODES = { dps: 0, tank: 1, custom: 2 };
const CODE_PRESETS = ["dps", "tank", "custom"];
const SYNCHRO_SCALE = 100;

const BASE64URL_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const BASE64URL_INDEX = new Map([...BASE64URL_CHARS].map((char, idx) => [char, idx]));

function writeVarint(bytes, value) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("Share value must be a non-negative safe integer");
  }
  let remaining = value;
  while (remaining >= 0x80) {
    bytes.push((remaining % 0x80) | 0x80);
    remaining = Math.floor(remaining / 0x80);
  }
  bytes.push(remaining);
}

function readVarint(bytes, cursor) {
  let result = 0;
  let multiplier = 1;
  let continuationBytes = 0;
  while (cursor.i < bytes.length) {
    const byte = bytes[cursor.i++];
    result += (byte & 0x7f) * multiplier;
    if (!(byte & 0x80)) {
      if (!Number.isSafeInteger(result)) throw new Error("Share value is too large");
      return result;
    }
    multiplier *= 0x80;
    continuationBytes += 1;
    if (continuationBytes > 7 || multiplier > Number.MAX_SAFE_INTEGER) {
      throw new Error("Malformed share integer");
    }
  }
  throw new Error("Truncated share data");
}

function zigzagEncode(value) {
  if (!Number.isSafeInteger(value)) throw new Error("Share value is not an integer");
  return value >= 0 ? value * 2 : -value * 2 - 1;
}

function zigzagDecode(value) {
  return value % 2 === 0 ? value / 2 : -(value + 1) / 2;
}

function bytesToBase64Url(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += BASE64URL_CHARS[b0 >> 2];
    out += BASE64URL_CHARS[((b0 & 0x03) << 4) | ((b1 ?? 0) >> 4)];
    if (b1 === undefined) break;
    out += BASE64URL_CHARS[((b1 & 0x0f) << 2) | ((b2 ?? 0) >> 6)];
    if (b2 === undefined) break;
    out += BASE64URL_CHARS[b2 & 0x3f];
  }
  return out;
}

function base64UrlToBytes(encoded) {
  if (typeof encoded !== "string" || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
    throw new Error("Invalid share link encoding");
  }
  if (encoded.length % 4 === 1) throw new Error("Invalid share link length");
  const bytes = [];
  for (let i = 0; i < encoded.length; i += 4) {
    const c0 = BASE64URL_INDEX.get(encoded[i]);
    const c1 = BASE64URL_INDEX.get(encoded[i + 1]);
    const c2 = encoded[i + 2] === undefined ? undefined : BASE64URL_INDEX.get(encoded[i + 2]);
    const c3 = encoded[i + 3] === undefined ? undefined : BASE64URL_INDEX.get(encoded[i + 3]);
    if (c0 === undefined || c1 === undefined) throw new Error("Invalid share link encoding");
    bytes.push((c0 << 2) | (c1 >> 4));
    if (c2 !== undefined) {
      bytes.push(((c1 & 0x0f) << 4) | (c2 >> 2));
      if (c3 !== undefined) {
        bytes.push(((c2 & 0x03) << 6) | c3);
      } else if ((c2 & 0x03) !== 0) {
        throw new Error("Invalid share link encoding");
      }
    } else if ((c1 & 0x0f) !== 0) {
      throw new Error("Invalid share link encoding");
    }
  }
  return bytes;
}

function factorial(n) {
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

function encodePermutation(order, baseOrder) {
  const available = [...baseOrder];
  let rank = 0;
  for (let i = 0; i < baseOrder.length; i++) {
    const idx = available.indexOf(order[i]);
    if (idx < 0) throw new Error("Invalid priority order");
    rank += idx * factorial(available.length - 1);
    available.splice(idx, 1);
  }
  return rank;
}

function decodePermutation(rank, baseOrder) {
  const total = factorial(baseOrder.length);
  if (!Number.isSafeInteger(rank) || rank < 0 || rank >= total) {
    throw new Error("Invalid priority rank");
  }
  const available = [...baseOrder];
  const order = [];
  let remaining = rank;
  while (available.length) {
    const factor = factorial(available.length - 1);
    const idx = Math.floor(remaining / factor);
    remaining %= factor;
    order.push(available.splice(idx, 1)[0]);
  }
  return order;
}

function isStatPermutation(order) {
  if (!Array.isArray(order) || order.length !== STAT_KEYS.length) return false;
  const seen = new Set();
  for (const key of order) {
    if (!STAT_KEYS.includes(key) || seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

function sameOrder(a, b) {
  return a.length === b.length && a.every((value, idx) => value === b[idx]);
}

function normalizeSynchro(value) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.round(num * SYNCHRO_SCALE) : 0;
}

function normalizeCount(value) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.trunc(num) : 0;
}

function resolvePriorityTiers(state) {
  if (isValidPriorityTiers(state?.priorityTiers)) {
    return clonePriorityTiers(state.priorityTiers);
  }
  if (isStatPermutation(state?.priority)) {
    return legacyPriorityToTiers(state.priority);
  }
  return clonePriorityTiers(WEIGHT_PRESETS.dps.tiers);
}

function resolvePresetCode(tiers) {
  if (priorityTiersEqual(tiers, WEIGHT_PRESETS.dps.tiers)) {
    return PRESET_CODES.dps;
  }
  if (priorityTiersEqual(tiers, WEIGHT_PRESETS.tank.tiers)) {
    return PRESET_CODES.tank;
  }
  return PRESET_CODES.custom;
}

export function encodeShareState(state) {
  const bytes = [];
  writeVarint(bytes, SHARE_VERSION);

  const enabledSet = state.enabled instanceof Set
    ? state.enabled
    : new Set(Array.isArray(state.enabled) ? state.enabled : PET_IDS);
  let enabledMask = 0;
  for (let i = 0; i < PET_COUNT; i++) {
    if (enabledSet.has(PET_IDS[i])) enabledMask |= 1 << i;
  }
  const enabledCustom = enabledMask !== FULL_PET_MASK;

  let synchroMask = 0;
  const synchroValues = [];
  for (let i = 0; i < PET_COUNT; i++) {
    const id = PET_IDS[i];
    const scaled = normalizeSynchro(state.synchro?.[id] ?? DEFAULT_SYNCHRO[id]);
    if (scaled !== normalizeSynchro(DEFAULT_SYNCHRO[id])) {
      synchroMask |= 1 << i;
      synchroValues.push(scaled);
    }
  }
  const synchroCustom = synchroMask !== 0;

  let materialsMask = 0;
  const materialValues = [];
  for (let i = 0; i < MATERIAL_SLOTS.length; i++) {
    const [role, tier] = MATERIAL_SLOTS[i];
    const value = normalizeCount(state.materials?.[role]?.[tier] ?? DEFAULT_MATERIALS[role][tier]);
    const defaultValue = normalizeCount(DEFAULT_MATERIALS[role][tier]);
    if (value !== defaultValue) {
      materialsMask |= 1 << i;
      materialValues.push(value);
    }
  }
  const materialsCustom = materialsMask !== 0;

  const progressEntries = [];
  for (let i = 0; i < PET_COUNT; i++) {
    const pet = FANTOMON_CATALOG[i];
    const progress = normalizePetProgress(
      PET_TREES[pet.role] ?? [],
      state.progress?.[pet.id]
    );
    if (
      progress.completedPages > 0 ||
      progress.fullNodes > 0 ||
      progress.partialNodes.length > 0
    ) {
      progressEntries.push({ petIndex: i, ...progress });
    }
  }
  const progressCustom = progressEntries.length > 0;

  const priorityTiers = resolvePriorityTiers(state);
  const presetCode = resolvePresetCode(priorityTiers);
  const customTierLayout = presetCode === PRESET_CODES.custom;

  const flags =
    (enabledCustom ? 1 : 0) |
    (synchroCustom ? 2 : 0) |
    (materialsCustom ? 4 : 0) |
    (presetCode << 3) |
    (progressCustom ? 32 : 0) |
    (customTierLayout ? 64 : 0);
  writeVarint(bytes, flags);

  if (enabledCustom) writeVarint(bytes, enabledMask);
  if (synchroCustom) {
    writeVarint(bytes, synchroMask);
    for (const value of synchroValues) writeVarint(bytes, zigzagEncode(value));
  }
  if (materialsCustom) {
    writeVarint(bytes, materialsMask);
    for (const value of materialValues) writeVarint(bytes, zigzagEncode(value));
  }
  if (progressCustom) {
    writeVarint(bytes, progressEntries.length);
    for (const entry of progressEntries) {
      writeVarint(bytes, entry.petIndex);
      writeVarint(bytes, entry.completedPages);
      writeVarint(bytes, entry.fullNodes);
      writeVarint(bytes, entry.partialNodes.length);
      for (const level of entry.partialNodes) writeVarint(bytes, level);
    }
  }
  if (presetCode === PRESET_CODES.custom) {
    const order = flattenPriorityTiers(priorityTiers);
    writeVarint(bytes, encodePermutation(order, STAT_KEYS));
    writeVarint(bytes, priorityTiers.main.length);
    writeVarint(bytes, priorityTiers.secondary.length);
  }

  return bytesToBase64Url(bytes);
}

export function decodeShareState(encoded) {
  const bytes = base64UrlToBytes(encoded);
  const cursor = { i: 0 };
  const version = readVarint(bytes, cursor);
  if (version !== SHARE_VERSION) throw new Error("Unsupported share link version");

  const flags = readVarint(bytes, cursor);
  if (flags > 0x7f) throw new Error("Invalid share flags");
  const presetCode = (flags >> 3) & 0x03;
  if (presetCode >= CODE_PRESETS.length) throw new Error("Invalid share preset");
  const tieredCustom = (flags & 64) !== 0;
  if (tieredCustom && presetCode !== PRESET_CODES.custom) {
    throw new Error("Invalid share flags");
  }

  const enabled = new Set(PET_IDS);
  if (flags & 1) {
    const mask = readVarint(bytes, cursor);
    if (mask > FULL_PET_MASK) throw new Error("Invalid pet mask");
    enabled.clear();
    for (let i = 0; i < PET_COUNT; i++) {
      if (mask & (1 << i)) enabled.add(PET_IDS[i]);
    }
  }

  const synchro = { ...DEFAULT_SYNCHRO };
  if (flags & 2) {
    const mask = readVarint(bytes, cursor);
    if (mask > FULL_PET_MASK) throw new Error("Invalid synchro mask");
    for (let i = 0; i < PET_COUNT; i++) {
      if (!(mask & (1 << i))) continue;
      const value = zigzagDecode(readVarint(bytes, cursor)) / SYNCHRO_SCALE;
      synchro[PET_IDS[i]] = value;
    }
  }

  const materials = Object.fromEntries(
    ROLES.map((role) => [role, { ...DEFAULT_MATERIALS[role] }])
  );
  if (flags & 4) {
    const mask = readVarint(bytes, cursor);
    if (mask > FULL_MATERIAL_MASK) throw new Error("Invalid materials mask");
    for (let i = 0; i < MATERIAL_SLOTS.length; i++) {
      if (!(mask & (1 << i))) continue;
      const [role, tier] = MATERIAL_SLOTS[i];
      materials[role][tier] = zigzagDecode(readVarint(bytes, cursor));
    }
  }

  const progress = Object.fromEntries(
    FANTOMON_CATALOG.map((pet) => [pet.id, createEmptyProgress()])
  );
  if (flags & 32) {
    const count = readVarint(bytes, cursor);
    if (count > PET_COUNT) throw new Error("Invalid progress count");
    let lastIndex = -1;
    for (let n = 0; n < count; n++) {
      const petIndex = readVarint(bytes, cursor);
      if (petIndex >= PET_COUNT || petIndex <= lastIndex) {
        throw new Error("Invalid progress pet index");
      }
      lastIndex = petIndex;
      const completedPages = readVarint(bytes, cursor);
      const fullNodes = readVarint(bytes, cursor);
      const partialCount = readVarint(bytes, cursor);
      if (
        completedPages > MAX_APTITUDE_PAGES ||
        fullNodes > 34 ||
        partialCount > 34
      ) {
        throw new Error("Invalid progress values");
      }
      const partialNodes = [];
      for (let i = 0; i < partialCount; i++) {
        const level = readVarint(bytes, cursor);
        if (level < 1 || level > 9) throw new Error("Invalid partial node level");
        partialNodes.push(level);
      }
      const pet = FANTOMON_CATALOG[petIndex];
      progress[pet.id] = normalizePetProgress(
        PET_TREES[pet.role] ?? [],
        { completedPages, fullNodes, partialNodes }
      );
    }
  }

  const preset = CODE_PRESETS[presetCode];
  let priorityTiers;
  let priorityWasLegacy = false;
  let legacyPriorityOrder = null;

  if (presetCode === PRESET_CODES.custom) {
    const order = decodePermutation(readVarint(bytes, cursor), STAT_KEYS);
    if (tieredCustom) {
      const mainCount = readVarint(bytes, cursor);
      const secondaryCount = readVarint(bytes, cursor);
      if (
        mainCount > STAT_KEYS.length ||
        secondaryCount > STAT_KEYS.length - mainCount
      ) {
        throw new Error("Invalid share priority tiers");
      }
      priorityTiers = {
        main: order.slice(0, mainCount),
        secondary: order.slice(mainCount, mainCount + secondaryCount),
        low: order.slice(mainCount + secondaryCount),
      };
    } else {
      priorityTiers = legacyPriorityToTiers(order);
      const oldDpsOrder = flattenPriorityTiers(WEIGHT_PRESETS.dps.tiers);
      const oldTankOrder = flattenPriorityTiers(WEIGHT_PRESETS.tank.tiers);
      if (!sameOrder(order, oldDpsOrder) && !sameOrder(order, oldTankOrder)) {
        priorityWasLegacy = true;
        legacyPriorityOrder = [...order];
      }
    }
  } else {
    priorityTiers = clonePriorityTiers(WEIGHT_PRESETS[preset].tiers);
  }

  if (cursor.i !== bytes.length) throw new Error("Unexpected trailing share data");

  return {
    enabled: PET_IDS.filter((id) => enabled.has(id)),
    synchro,
    materials,
    progress,
    preset,
    priorityTiers,
    priority: flattenPriorityTiers(priorityTiers),
    priorityWasLegacy,
    legacyPriorityOrder,
  };
}

export function buildShareUrl(state, baseUrl) {
  const url = new URL(baseUrl);
  url.searchParams.delete(SHARE_PARAM);
  url.hash = `${SHARE_PARAM}=${encodeShareState(state)}`;
  return url.toString();
}

export function readShareParam(locationLike) {
  const hash = locationLike.hash?.startsWith("#")
    ? locationLike.hash.slice(1)
    : locationLike.hash ?? "";
  if (hash) {
    const hashParams = new URLSearchParams(hash);
    if (hashParams.has(SHARE_PARAM)) return hashParams.get(SHARE_PARAM);
  }
  const queryParams = new URLSearchParams(locationLike.search ?? "");
  if (queryParams.has(SHARE_PARAM)) return queryParams.get(SHARE_PARAM);
  return null;
}
