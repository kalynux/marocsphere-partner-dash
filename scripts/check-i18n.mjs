// Checks the translations: the three languages have the same keys and the same {{params}}, every
// key the code names exists, and every key is used. Run in CI: `node scripts/check-i18n.mjs` (exit 1 on a problem).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const LANGS = ['fr', 'en', 'ar'];
const I18N = join(ROOT, 'public/assets/i18n');
const SRC = join(ROOT, 'src/app');

/**
 * Keys built at run time (`'ORDER_STATUS.' + o.status`): the code cannot be read for them, so
 * each family lists its values here, from the API's enums.
 */
const family = (prefix, values, suffixes = ['']) => values.flatMap((v) => suffixes.map((s) => `${prefix}${v}${s}`));
const BOOKING_STATUSES = ['PENDING_PAYMENT', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'COMPLETED', 'NO_SHOW', 'REJECTED', 'EXPIRED', 'CANCELLED'];
const ORDER_STATUSES = ['AWAITING_PAYMENT', 'TO_SHIP', 'SHIPPED', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNED', 'CANCELLED'];
const SHIPMENT_STATUSES = ['LABEL_CREATED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'EXCEPTION', 'RETURNED'];
const PRODUCT_CATEGORIES = ['TEXTILES', 'HOME_DECOR', 'JEWELRY', 'POTTERY_CERAMICS', 'LEATHERWORK', 'METALWORK', 'WOODWORK', 'BEAUTY_WELLNESS', 'FOOD_SPICES', 'MUSICAL_INSTRUMENTS', 'CARPETS_RUGS', 'BASKETRY', 'OTHER'];
const CRAFTS = ['CARPETS', 'WEAVING', 'EMBROIDERY', 'POTTERY', 'ZELLIGE', 'LEATHERWORK', 'JEWELRY', 'WOODWORK', 'METALWORK', 'BASKETRY', 'MUSICAL_INSTRUMENTS', 'COSMETICS', 'FOOD', 'OTHER'];
const EXPERIENCE_CATEGORIES = ['CULTURAL', 'ADVENTURE', 'CULINARY', 'NATURE', 'WELLNESS', 'HISTORICAL', 'OTHER'];
const PARTNER_KINDS = [
  'PROVIDER_BOOKING_TO_ANSWER', 'PROVIDER_BOOKING_EXPIRED', 'PROVIDER_BOOKING_CANCELLED', 'PROVIDER_ORDER_TO_SHIP',
  'PROVIDER_ORDER_CANCELLED', 'PROVIDER_ORDER_RETURNED', 'PROVIDER_REVIEW_RECEIVED', 'PROVIDER_PAYOUT_PAID',
  'PAYOUT_ACCOUNT_CHANGED', 'MESSAGE_RECEIVED', 'SUPPORT_CONVERSATION_CLOSED', 'PROVIDER_BOOKING_REMINDER',
  'PROVIDER_ORDER_REMINDER', 'PROVIDER_PAYOUT_PREPARED', 'PROVIDER_PAYOUT_FAILED', 'PROVIDER_LISTING_HIDDEN',
  ...family('PROVIDER_DEPARTURE_', ['JOINED', 'LEFT', 'APPROVED', 'CONFIRMED', 'CANCELLED_MINIMUM_NOT_REACHED', 'CANCELLED_NOT_APPROVED', 'CANCELLED_STAFF']),
  'PROVIDER_LISTING_SHOWN', 'REPORT_DECIDED_ACTION_TAKEN', 'REPORT_DECIDED_NO_PROBLEM_FOUND',
];
const DYNAMIC = [
  ...family('BOOKING_STATUS.', BOOKING_STATUSES),
  ...family('ORDER_STATUS.', ORDER_STATUSES),
  ...family('SHIPMENT_STATUS.', SHIPMENT_STATUSES),
  ...family('PUBLISH_STATUS.', ['DRAFT', 'PUBLISHED', 'UNPUBLISHED']),
  ...family('DEPARTURE_STATUS.', ['PROPOSED', 'OPEN', 'CONFIRMED', 'CANCELLED', 'OVER']),
  ...family('DEPARTURES.CAUSE_', ['MINIMUM_NOT_REACHED', 'NOT_APPROVED', 'HOST', 'STAFF', 'HOST_LEFT']),
  ...family('PUBLISH_FILTER.', ['ALL', 'DRAFT', 'PUBLISHED', 'UNPUBLISHED']),
  ...family('CATEGORY.', PRODUCT_CATEGORIES),
  ...family('CRAFT.', CRAFTS),
  ...family('EXPERIENCE_CATEGORY.', EXPERIENCE_CATEGORIES),
  ...family('OFFERING.', ['WORKSHOP', 'EXPERIENCE', 'GUIDE']),
  ...family('CANCELLED_BY.', ['CLIENT', 'ARTISAN', 'GUIDE', 'ADMIN', 'SYSTEM']),
  ...family('BADGE.', ['NONE', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'MASTER_ARTISAN']),
  ...family('SOURCE.', ['LOCAL', 'REGIONAL', 'NATIONAL', 'INTERNATIONAL', 'UNKNOWN']),
  ...family('ENERGY.', ['SOLAR', 'WIND', 'HYDRO', 'MIXED', 'FOSSIL']),
  ...family('PRODUCTION.', ['HANDMADE', 'MIXED', 'MACHINE_ASSISTED']),
  ...family('PACKAGING.', ['ECO_FRIENDLY', 'RECYCLED', 'STANDARD', 'PLASTIC_HEAVY']),
  ...family('EARNING_STATUS.', ['HELD', 'RELEASED', 'PAID', 'REVERSED']),
  ...family('EARNING_SOURCE.', ['BOOKING', 'ORDER', 'ADJUSTMENT']),
  ...family('PAYOUT_STATUS.', ['PENDING', 'PAID', 'FAILED']),
  ...family('CERTIFICATION.', ['PENDING', 'CERTIFIED', 'REJECTED']),
  ...family('GUIDE_PROFILE.CERTIFICATION_TEXT_', ['PENDING', 'CERTIFIED', 'REJECTED']),
  ...family('PLATFORM_REVIEW.STATUS_', ['PENDING', 'APPROVED', 'REJECTED']),
  ...family('PRODUCT.TAB_', ['DETAILS', 'IMAGES', 'AVAILABILITY', 'SUSTAINABILITY']),
  ...family('PROFILE.TAB_', ['PROFILE', 'POINT', 'ACCOUNT', 'EMAIL', 'PASSWORD', 'REVIEW']),
  ...family('REPORT.REASON.', ['SCAM', 'FALSE_INFORMATION', 'COUNTERFEIT', 'OFFENSIVE', 'SEXUAL_OR_VIOLENT', 'PAYMENT_OUTSIDE', 'SPAM', 'OTHER']),
  ...family('REVIEWS.SORT_', ['NEWEST', 'RATING_DESC', 'RATING_ASC']),
  ...family('NOTIF_KIND.', PARTNER_KINDS, ['.TITLE', '.MESSAGE']),
];

function flatten(obj, prefix = '', out = new Map()) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') flatten(v, key, out);
    else out.set(key, String(v));
  }
  return out;
}

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else if (/\.(html|ts)$/.test(name) && !name.endsWith('.spec.ts')) out.push(path);
  }
  return out;
}

const params = (text) => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort().join(',');

const problems = [];
const tables = Object.fromEntries(LANGS.map((l) => [l, flatten(JSON.parse(readFileSync(join(I18N, `${l}.json`), 'utf8')))]));
const reference = tables.fr;

for (const lang of LANGS.slice(1)) {
  for (const key of reference.keys()) if (!tables[lang].has(key)) problems.push(`${lang}: missing ${key}`);
  for (const key of tables[lang].keys()) if (!reference.has(key)) problems.push(`fr: missing ${key} (in ${lang})`);
  for (const [key, text] of tables[lang]) {
    if (reference.has(key) && params(text) !== params(reference.get(key))) {
      problems.push(`${lang}: ${key} has {{${params(text)}}}, fr has {{${params(reference.get(key))}}}`);
    }
  }
}

// A quoted string made of upper-case words joined by dots is a translation key.
const KEY = /['"`]([A-Z][A-Z0-9_]*(?:\.[A-Z0-9_]+)+)['"`]/g;
const used = new Map();
for (const file of files(SRC)) {
  for (const m of readFileSync(file, 'utf8').matchAll(KEY)) {
    // `'CART.STATUS_' + status`: the start of a family listed in DYNAMIC.
    if (!m[1].endsWith('_') && !used.has(m[1])) used.set(m[1], file.slice(SRC.length + 1));
  }
}
for (const key of DYNAMIC) if (!used.has(key)) used.set(key, '(built at run time)');
for (const [key, where] of used) {
  if (!reference.has(key)) problems.push(`fr: missing ${key}, used in ${where}`);
}
// A key nothing names is dead text that still has to be translated three times.
for (const key of reference.keys()) if (!used.has(key)) problems.push(`fr: ${key} is not used by the code`);

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} translation problem(s).`);
  process.exit(1);
}
console.log(`Translations OK: ${reference.size} keys in ${LANGS.join(', ')}, ${used.size} used by the code.`);
