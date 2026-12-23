// Updated to the new column name
export const SCHEMA_CLASSIFICATION_COLUMN = "complianceClassification";

const FAMILY_ORDER = {
  usps: 0,
  optanonConsent: 1,
  wellKnown: 2,
  gpp: 3,
};

const FIELD_ORDER = {
  SaleOptOut: 0,
  SharingOptOut: 1,
  TargetedAdvertisingOptOut: 2,
};

export const SIGNAL_STATUSES = ["opted_out", "did_not_opt_out", "not_applicable", "invalid", "missing", "none"];
// Everything that is neither a successful opt-out nor a failure to opt out.
export const OTHER_STATUSES = ["not_applicable", "invalid", "missing", "none"];

const STATUS_ORDER = {
  opted_out: 0,
  did_not_opt_out: 1,
  other: 2,
  not_applicable: 3,
  invalid: 4,
  missing: 5,
  none: 6,
  invalid_missing: 7,
};

export const STATUS_LABELS = {
  opted_out: "Opted Out",
  did_not_opt_out: "Did Not Opt Out",
  other: "Other",
  not_applicable: "Not Applicable",
  invalid: "Invalid",
  missing: "Missing",
  none: "None",
  invalid_missing: "Invalid or Missing", // pre-1.2.0 data only
};

export const RESULT_MODES = { OVERALL: "overall", TECHNICAL: "technical" };
export const RESULT_MODE_LABELS = {
  overall: "Compliance Result",
  technical: "Technical Result",
};

export const COMPLIANCE_RESULTS = {
  OPTED_OUT: "Opted Out",
  DID_NOT_OPT_OUT: "Did Not Opt Out",
  INCONCLUSIVE: "Inconclusive",
  NONE: "None",
};

const FAMILY_LABELS = {
  usps: "USPS",
  optanonConsent: "Optanon Consent",
  wellKnown: "Well-Known",
  gpp: "GPP",
};

const ALLOWED_STATUSES = new Set([
  "opted_out",
  "did_not_opt_out",
  "not_applicable",
  "invalid",
  "missing",
  "invalid_missing",
]);

const GPP_ALLOWED_FIELDS = new Set(Object.keys(FIELD_ORDER));

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseJsonLike(input) {
  if (typeof input !== "string") return input;
  const trimmed = input.trim();
  if (!trimmed) return "";

  try {
    return JSON.parse(trimmed);
  } catch {
    const normalized = trimmed
      .replace(/\bNone\b/g, "null")
      .replace(/\bTrue\b/g, "true")
      .replace(/\bFalse\b/g, "false")
      .replace(/'/g, '"');
    try {
      return JSON.parse(normalized);
    } catch {
      return input;
    }
  }
}

function humanizeIdentifier(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function normalizeStateSortKey(state) {
  return state === "US" ? "00-US" : String(state || "");
}

function buildEntry(entry) {
  const token = buildSchemaToken(entry);
  return {
    ...entry,
    token,
    label: getSchemaTokenLabel(token),
    description: getSchemaTokenDescription(token),
  };
}

function compareEntries(a, b) {
  const familyDiff =
    (FAMILY_ORDER[a.family] ?? Number.MAX_SAFE_INTEGER) -
    (FAMILY_ORDER[b.family] ?? Number.MAX_SAFE_INTEGER);
  if (familyDiff !== 0) return familyDiff;

  if (a.family === "gpp" && b.family === "gpp") {
    const stateDiff = normalizeStateSortKey(a.state).localeCompare(
      normalizeStateSortKey(b.state)
    );
    if (stateDiff !== 0) return stateDiff;

    const fieldDiff =
      (FIELD_ORDER[a.field] ?? Number.MAX_SAFE_INTEGER) -
      (FIELD_ORDER[b.field] ?? Number.MAX_SAFE_INTEGER);
    if (fieldDiff !== 0) return fieldDiff;
  }

  return (
    (STATUS_ORDER[a.status] ?? Number.MAX_SAFE_INTEGER) -
    (STATUS_ORDER[b.status] ?? Number.MAX_SAFE_INTEGER)
  );
}

// Lowercases and strips punctuation/underscores so that variants such as
// "Invalid/Missing", "Invalid Missing", "Invalid or Missing", "invalid_missing"
// all collapse to the same comparison key.
function toComparisonKey(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Maps 1.1.0 human-readable statuses (and any spelling variant) to the
// 1.0.0 internal statuses
function normalizeStatus(rawStatus) {
  const statusStr = String(rawStatus || "").trim();
  switch (toComparisonKey(statusStr)) {
    case "opted out":
      return "opted_out";
    case "did not opt out":
      return "did_not_opt_out";
    case "missing":
      return "missing";
    case "none":
      return "none";
    case "invalid missing":
    case "invalid or missing":
    case "invalid and missing":
      return "invalid_missing";
    case "invalid":
      return "invalid";
    case "not applicable":
      return "not_applicable";
    default:
      return statusStr;
  }
}

function normalizeComplianceResult(rawResult) {
  const trimmed = String(rawResult ?? "").trim();
  switch (toComparisonKey(trimmed).replace(/ /g, "")) {
    case "optedout":
      return COMPLIANCE_RESULTS.OPTED_OUT;
    case "didnotoptout":
      return COMPLIANCE_RESULTS.DID_NOT_OPT_OUT;
    case "inconclusive":
    case "inconsistent":
      return COMPLIANCE_RESULTS.INCONCLUSIVE;
    case "none":
      return COMPLIANCE_RESULTS.NONE;
    default:
      return trimmed;
  }
}

function collectTopLevelClassification(entries, errors, family, value) {
  // Support for 1.1.0 string "None"
  if (value == null || value === "None") return;

  if (!isPlainObject(value)) {
    errors.push(`${family} must be an object, null, or "None".`);
    return;
  }

  // Graceful fallback allows it to parse 1.0.0 schemas using 'status' too
  const rawStatus = value.complianceClassification !== undefined 
    ? value.complianceClassification 
    : value.status;
  
  const status = normalizeStatus(rawStatus);

  if (status === "none") return;

  if (!ALLOWED_STATUSES.has(status)) {
    errors.push(`${family} has unsupported status "${rawStatus}".`);
    return;
  }

  entries.push(
    buildEntry({
      family,
      status,
    })
  );
}

function collectGppClassification(entries, errors, value) {
  if (value == null || value === "None") return;

  if (!isPlainObject(value)) {
    errors.push("gpp must be an object, null, or \"None\".");
    return;
  }

  // Handle both 1.0.0 (classifications) and 1.1.0 (complianceClassifications)
  const classifications = value.complianceClassifications || value.classifications;
  
  if (!Array.isArray(classifications)) {
    errors.push("gpp classifications array is missing or invalid.");
    return;
  }

  classifications.forEach((item, index) => {
    if (!isPlainObject(item)) {
      errors.push(`gpp classification [${index}] must be an object.`);
      return;
    }

    // Handle both 1.0.0 (state) and 1.1.0 (section)
    const state = String(item.section || item.state || "").trim();
    const field = String(item.field || "").trim();
    
    // Handle both 1.0.0 (status) and 1.1.0 (complianceClassification)
    const rawStatus = item.complianceClassification !== undefined 
      ? item.complianceClassification 
      : item.status;
    const status = normalizeStatus(rawStatus);

    if (!state) {
      errors.push(`gpp classification [${index}] is missing a state/section.`);
      return;
    }
    if (!GPP_ALLOWED_FIELDS.has(field)) {
      errors.push(
        `gpp classification [${index}] has unsupported field "${field}".`
      );
      return;
    }
    if (status === "none") return;
    if (!ALLOWED_STATUSES.has(status)) {
      errors.push(
        `gpp classification [${index}] has unsupported status "${rawStatus}".`
      );
      return;
    }

    // We keep the internal property name as "state" so the rest of the app 
    // (and the UI filters) don't have to change!
    entries.push(
      buildEntry({
        family: "gpp",
        state, 
        field,
        status,
      })
    );
  });
}

export function buildSchemaToken(entry) {
  if (!entry || !entry.family || !entry.status) return "";
  if (entry.family === "gpp") {
    return `gpp|${entry.state}|${entry.field}|${entry.status}`;
  }
  return `${entry.family}|${entry.status}`;
}

export function parseSchemaToken(token) {
  const parts = String(token || "").split("|");
  if (parts[0] === "gpp" && parts.length === 4) {
    return {
      family: "gpp",
      state: parts[1],
      field: parts[2],
      status: parts[3],
    };
  }
  if (parts.length === 2) {
    return {
      family: parts[0],
      status: parts[1],
    };
  }
  return null;
}

export function getSchemaTokenLabel(token) {
  const parsed = parseSchemaToken(token);
  if (!parsed) return String(token || "");

  const statusLabel = STATUS_LABELS[parsed.status] || humanizeIdentifier(parsed.status);
  if (parsed.family === "gpp") {
    return `${FAMILY_LABELS.gpp}: ${parsed.state} ${humanizeIdentifier(parsed.field)} (${statusLabel})`;
  }

  const familyLabel =
    FAMILY_LABELS[parsed.family] || humanizeIdentifier(parsed.family);
  return `${familyLabel}: ${statusLabel}`;
}

export function getSchemaTokenDescription(token) {
  const parsed = parseSchemaToken(token);
  if (!parsed) return "";

  const statusLabel = STATUS_LABELS[parsed.status] || humanizeIdentifier(parsed.status);
  if (parsed.family === "gpp") {
    return `Counts sites whose GPP classification includes ${parsed.state} ${humanizeIdentifier(parsed.field)} with status "${statusLabel}".`;
  }

  const familyLabel =
    FAMILY_LABELS[parsed.family] || humanizeIdentifier(parsed.family);
  return `Counts sites whose ${familyLabel} schema classification is "${statusLabel}".`;
}

export function sortSchemaTokens(tokens) {
  return [...tokens].sort((left, right) => {
    const leftEntry = parseSchemaToken(left);
    const rightEntry = parseSchemaToken(right);
    if (!leftEntry || !rightEntry) {
      return String(left).localeCompare(String(right));
    }
    return compareEntries(leftEntry, rightEntry);
  });
}

export function parseSchemaClassificationCell(rawValue) {
  const emptyResult = {
    parsed: null,
    entries: [],
    tokens: [],
    labels: {},
    descriptions: {},
    complianceResult: "",
    technicalResult: "",
    parseError: null,
  };

  if (rawValue == null) return emptyResult;
  if (typeof rawValue === "string" && rawValue.trim() === "") return emptyResult;

  const parsed = parseJsonLike(rawValue);
  if (!isPlainObject(parsed)) {
    return {
      ...emptyResult,
      parseError: `Could not parse ${SCHEMA_CLASSIFICATION_COLUMN} as a JSON object.`,
    };
  }

  const errors = [];
  const entries = [];
  const hasKnownSections = ["usps", "optanonConsent", "wellKnown", "gpp"].some(
    (key) => Object.hasOwn(parsed, key)
  );

  if (!hasKnownSections) {
    errors.push(
      `${SCHEMA_CLASSIFICATION_COLUMN} is missing expected classification sections.`
    );
  }

  collectTopLevelClassification(entries, errors, "usps", parsed.usps);
  collectTopLevelClassification(
    entries,
    errors,
    "optanonConsent",
    parsed.optanonConsent
  );
  collectTopLevelClassification(entries, errors, "wellKnown", parsed.wellKnown);
  collectGppClassification(entries, errors, parsed.gpp);

  entries.sort(compareEntries);

  const tokens = [];
  const labels = {};
  const descriptions = {};
  entries.forEach((entry) => {
    tokens.push(entry.token);
    labels[entry.token] = entry.label;
    descriptions[entry.token] = entry.description;
  });

  // Extract the new complianceResult field (falling back if missing)
  const complianceResult = normalizeComplianceResult(parsed.complianceResult);
  // GPP and OptanonConsent only, before comparing with the Well-Known file.
  const technicalResult = normalizeComplianceResult(parsed.technicalResult);

  return {
    parsed,
    entries,
    tokens,
    labels,
    descriptions,
    complianceResult, // Export it here
    technicalResult,
    parseError: errors.length > 0 ? errors.join(" ") : null,
  };
}

export function getSchemaClassificationForRow(row) {
  return parseSchemaClassificationCell(row?.[SCHEMA_CLASSIFICATION_COLUMN]);
}

/** The overall or technical result of a parsed row, depending on the mode. */
export function getResultForMode(schema, mode) {
  return mode === RESULT_MODES.TECHNICAL ? schema?.technicalResult : schema?.complianceResult;
}

export function isSchemaRowNonCompliant(schemaResult) {
  return schemaResult?.complianceResult === COMPLIANCE_RESULTS.DID_NOT_OPT_OUT;
}

/**
 * Whether a parsed row matches a signal filter token. "none" matches rows with
 * no entry for that signal (or GPP section and field); "other" matches any
 * status that is neither opted_out nor did_not_opt_out, including "none".
 */
export function schemaMatchesToken(schema, token) {
  const target = parseSchemaToken(token);
  if (!target || !schema?.parsed) return false;
  if (target.status !== "none" && target.status !== "other") {
    return schema.tokens.includes(token);
  }
  const prefix = token.slice(0, token.lastIndexOf("|") + 1);
  const found = schema.tokens.find((t) => t.startsWith(prefix));
  if (!found) return true;
  return target.status === "other" &&
    !["opted_out", "did_not_opt_out"].includes(parseSchemaToken(found).status);
}

/** Every selectable filter token for the signals and GPP sections in the data. */
export function expandSchemaTokens(tokens) {
  const prefixes = new Set(["usps|", "optanonConsent|", "wellKnown|"]);
  for (const token of tokens) {
    const parsed = parseSchemaToken(token);
    if (parsed?.family !== "gpp") continue;
    Object.keys(FIELD_ORDER).forEach((field) => prefixes.add(`gpp|${parsed.state}|${field}|`));
  }
  const all = [...prefixes].flatMap((prefix) =>
    [...SIGNAL_STATUSES, "other"]
      .filter((status) => !(prefix === "optanonConsent|" && status === "not_applicable"))
      .map((status) => prefix + status)
  );
  return sortSchemaTokens(all);
}
