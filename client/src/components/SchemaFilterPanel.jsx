import { Fragment, useMemo, useState, useEffect } from "react";
import { parseSchemaToken, OTHER_STATUSES, STATUS_LABELS } from "../utils/schemaClassification.js";
import Tooltip from "./Tooltip.jsx";
import { STATUS_COLOR_PALETTES } from "../utils/colorPalettes.js";
import { formatStateLabel, crawlStateToGppState } from "../utils/stateLabels.js";

// GPP has its own card, rendered between OptanonConsent and Well-Known.
const FAMILY_CONFIG = [
  { key: "optanonConsent", label: "OptanonConsent Cookie", icon: "🍪" },
  { key: "wellKnown",      label: "Well-Known Endpoint",  icon: "🌐" },
  { key: "usps",           label: "USPS",                icon: "🔒" },
];

const USPS_WARNING = "The US Privacy String is a deprecated signal. It is shown for reference and does not count toward the Compliance Result.";

const GPP_STATE_NAMES = {
  US: "usnat",
  CA: "usca",
  CO: "usco",
  CT: "usct",
  VA: "usva",
  NJ: "usnj",
  TX: "ustx",
  MT: "usmt",
  OR: "usor",
};

const GPP_SECTION_TO_STATE_CODE = Object.fromEntries(
  Object.entries(GPP_STATE_NAMES).map(([code, section]) => [section, code])
);

function normalizeStateCode(state) {
  return GPP_SECTION_TO_STATE_CODE[state] || state;
}

const NAT_ALL_FIELDS = ["SaleOptOut", "SharingOptOut", "TargetedAdvertisingOptOut"];
const STATE_CA_FIELDS = ["SaleOptOut", "SharingOptOut"];
const STATE_OTHER_FIELDS = ["SaleOptOut", "TargetedAdvertisingOptOut"];

function stateFieldsForState(state) {
  return normalizeStateCode(state) === "CA" ? STATE_CA_FIELDS : STATE_OTHER_FIELDS;
}

function fieldsForState(state) {
  return normalizeStateCode(state) === "US" ? NAT_ALL_FIELDS : stateFieldsForState(state);
}

const GPP_FIELD_SHORT = {
  SaleOptOut:                "Sale",
  SharingOptOut:             "Sharing",
  TargetedAdvertisingOptOut: "Targeted Ads",
};

const GPP_USNAT_FIELD_NOTES = {
  SharingOptOut:             "Only legally applies to CA",
  TargetedAdvertisingOptOut: "Does not legally apply to CA",
};

const GPP_USNAT_TABLE_SHARING_EXCEPTIONS = new Set(["CT", "CO", "NJ_NY"]);

function usnatTableFieldNote(field, tableState) {
  if (field === "SharingOptOut" && GPP_USNAT_TABLE_SHARING_EXCEPTIONS.has(tableState)) {
    return `Does not legally apply to ${formatStateLabel(tableState)}`;
  }
  if (field === "TargetedAdvertisingOptOut" && tableState === "CA") {
    return "Does not legally apply to CA";
  }
  return null;
}

const FAMILY_DESCRIPTIONS = {
  usps: "The US Privacy String (USPS) is a legacy consent signal used by sites to communicate a user's privacy choices.",
  optanonConsent: "The OptanonConsent cookie is OneTrust's record of consent preferences. It counts as technical evidence.",
  wellKnown: "A file where a site declares whether it honors GPC. It is a declaration, not observed behavior, and is compared against the technical evidence.",
  gpp: "The Global Privacy Platform (GPP) string is a standardized consent signal covering multiple US state privacy laws, with separate sections per state.",
};

const STATUS_DESCRIPTIONS = {
  opted_out: "The signal shows an opt-out.",
  did_not_opt_out: "The signal shows no opt-out.",
  other: "Not Applicable, Invalid, Missing or None.",
  not_applicable: "The signal says the opt-out does not apply.",
  invalid: "The value is invalid or cannot be decoded.",
  missing: "Present before the GPC signal and absent after it.",
  none: "Not found before or after the GPC signal.",
};
const WELL_KNOWN_DESCRIPTIONS = {
  ...STATUS_DESCRIPTIONS,
  opted_out: "The file declares that the site honors GPC.",
  did_not_opt_out: "The file declares that the site does not honor GPC.",
};

function familyTokens(allTokens, family) {
  if (family === "gpp") return allTokens.filter((t) => t.startsWith("gpp|"));
  return allTokens.filter((t) => t.startsWith(family + "|"));
}

function statusTokens(subset, status) {
  return subset.filter((t) => t.endsWith("|" + status));
}

function partitionGpp(allTokens) {
  const result = {};
  allTokens.forEach((token) => {
    const parsed = parseSchemaToken(token);
    if (!parsed || parsed.family !== "gpp") return;
    const { state, field, status } = parsed;
    if (!result[state]) result[state] = {};
    if (!result[state][field]) result[state][field] = {};
    result[state][field][status] = token;
  });
  return result;
}

function sortedStates(stateMap) {
  return Object.keys(stateMap).sort((a, b) => {
    const na = normalizeStateCode(a);
    const nb = normalizeStateCode(b);
    if (na === "US") return -1;
    if (nb === "US") return 1;
    return na.localeCompare(nb);
  });
}

function PowerToggle({ on, onClick, label }) {
  return (
    <button
      className={`sfp__power-toggle ${on ? "sfp__power-toggle--on" : ""}`}
      onClick={onClick}
      aria-pressed={on}
      aria-label={`${label}: ${on ? "on" : "off"}`}
      title={on ? "Click to turn off" : "Click to turn on (shows Opted Out by default)"}
    >
      <span className="sfp__power-thumb" />
    </button>
  );
}

function WarningIcon() {
  return (
    <svg width="14" height="14" fill="#b45309" viewBox="0 0 16 16" aria-hidden="true" style={{ display: "block" }}>
      <path d="M8.982 1.566a1.13 1.13 0 0 0-1.964 0L.165 13.233c-.457.778.091 1.767.982 1.767h13.706c.891 0 1.439-.99.982-1.767zM8 5c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 5.995A.905.905 0 0 1 8 5zm.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2z" />
    </svg>
  );
}

// The arrow next to Other shows or hides a button for each value inside Other.
function StatusPills({ tokenFor, selectedSet, onToggle, size, label, descriptions = STATUS_DESCRIPTIONS }) {
  const all = ["opted_out", "did_not_opt_out", "other", ...OTHER_STATUSES]
    .map((status) => ({ status, token: tokenFor(status) }))
    .filter((o) => o.token);
  const hasSpecific = all.some((o) => OTHER_STATUSES.includes(o.status) && selectedSet.has(o.token));
  // Starts open when a specific value is already selected (e.g. from the URL).
  const [open, setOpen] = useState(hasSpecific);
  const shown = all.filter((o) => open || !OTHER_STATUSES.includes(o.status));
  const sizeClass = size === "sm" ? " sfp__status-pill--sm" : "";

  return (
    <div className={size === "sm" ? "sfp__gpp-field-pills" : "sfp__statuses"}>
      {shown.map(({ status, token }) => {
        const active = selectedSet.has(token);
        const color = STATUS_COLOR_PALETTES[status][0];
        const pill = (
          <Tooltip content={descriptions[status]} position="top">
            <button
              type="button"
              className={status === "other" ? "sfp__other-label" : `sfp__status-pill${sizeClass}${active ? " sfp__status-pill--on" : ""}`}
              aria-pressed={active}
              aria-label={status === "other" && size === "sm" ? STATUS_LABELS.other : undefined}
              onClick={() => onToggle([token], active, all.map((o) => o.token).filter((t) => t !== token))}
              style={status === "other" ? undefined : { borderColor: color, color: active ? "#07122b" : color, background: active ? `${color}22` : undefined }}
            >
              {status === "other" && size === "sm" ? "⋯" : STATUS_LABELS[status]}
            </button>
          </Tooltip>
        );
        if (status !== "other") return <Fragment key={status}>{pill}</Fragment>;
        // One oval holding two buttons: the filter itself and a narrow arrow.
        return (
          <span
            key={status}
            className={`sfp__status-pill${sizeClass} sfp__other-pill${active || (!open && hasSpecific) ? " sfp__status-pill--on" : ""}`}
            style={{ borderColor: color, color: active ? "#07122b" : color, background: active ? `${color}22` : undefined }}
          >
            {pill}
            <button
              type="button"
              // Stays highlighted while a hidden value is still selected.
              className={`sfp__other-arrow${!open && hasSpecific ? " sfp__other-arrow--active" : ""}`}
              aria-expanded={open}
              aria-label={`${open ? "Hide" : "Show"} the values in Other for ${label}`}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? "▴" : "▾"}
            </button>
          </span>
        );
      })}
    </div>
  );
}

function GppCard({ tokens, selectedSet, onToggleFamily, onAdd, onRemove, onReplace, onTogglePills, isOn, geoStates, viewMode }) {
  const gppMap = useMemo(() => partitionGpp(tokens), [tokens]);
  const states = useMemo(() => {
    const all = sortedStates(gppMap);
    if (!Array.isArray(geoStates) || geoStates.length === 0) return all;
    const relevant = new Set(["US", ...geoStates.map(crawlStateToGppState)]);
    return all.filter((s) => relevant.has(normalizeStateCode(s)));
  }, [gppMap, geoStates]);

  const getExpectedTokensForState = (state) => {
    const stateObj = gppMap[state] || {};
    const expectedTokens = [];
    const orderedFields = fieldsForState(state);
    orderedFields.forEach((field) => {
      ["opted_out", "did_not_opt_out", "other", ...OTHER_STATUSES].forEach((sk) => {
        expectedTokens.push(stateObj[field]?.[sk] || `gpp|${state}|${field}|${sk}`);
      });
    });
    return expectedTokens;
  };

  function toggleState(state) {
    const stateTokens = getExpectedTokensForState(state);
    const anyOn = stateTokens.some((t) => selectedSet.has(t));
    if (anyOn) {
      onRemove(stateTokens);
      return;
    }
    const toAdd = stateTokens.filter((t) => {
      const parsed = parseSchemaToken(t);
      return parsed?.field === "SaleOptOut" && parsed?.status === "opted_out";
    });
    const nextTokens = toAdd.length > 0 ? toAdd : stateTokens;
    if (viewMode === "table") {
      const siblingTokens = states
        .filter((s) => s !== state)
        .flatMap((s) => getExpectedTokensForState(s));
      onReplace(nextTokens, siblingTokens);
      return;
    }
    onAdd(nextTokens);
  }

  const stateButtonClass = (state) => {
    const stateTokens = getExpectedTokensForState(state);
    const anyOn = stateTokens.some((t) => selectedSet.has(t));
    const allOn = stateTokens.length > 0 && stateTokens.every((t) => selectedSet.has(t));
    if (allOn) return "sfp__state-chip sfp__state-chip--on";
    if (anyOn) return "sfp__state-chip sfp__state-chip--partial";
    return "sfp__state-chip";
  };

  const hasActiveSelection = (state) =>
    getExpectedTokensForState(state).some((t) => selectedSet.has(t));

  const detailStates = states.filter(hasActiveSelection);

  return (
    <div className={`sfp__family-card sfp__family-card--gpp ${isOn ? "sfp__family-card--on" : ""}`} style={{ margin: 0, boxSizing: "border-box", overflow: "hidden", width: "100%" }}>
      <div className="sfp__family-header" style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
        <div style={{ flex: "1 1 0%", minWidth: 0 }}>
          <Tooltip content={FAMILY_DESCRIPTIONS.gpp} position="top">
            <span className="sfp__family-label" style={{ whiteSpace: "normal", wordBreak: "break-word", overflowWrap: "anywhere", display: "block" }}>📋 GPP</span>
          </Tooltip>
        </div>
        <div style={{ flexShrink: 0 }}>
          <PowerToggle on={isOn} onClick={() => onToggleFamily("gpp")} label="GPP" />
        </div>
      </div>

      {isOn && (
        <div className="sfp__gpp-body">
          <div className="sfp__gpp-states" style={{ marginTop: "8px" }}>
            {states.map((state) => (
              <div key={state} className="sfp__gpp-state-wrapper">
                <button
                  className={stateButtonClass(state)}
                  onClick={() => toggleState(state)}
                  title={state}
                >
                  {GPP_STATE_NAMES[state] || state.toLowerCase()}
                </button>
              </div>
            ))}
          </div>

          {detailStates.length > 0 && (
            <div className="sfp__gpp-detail">
              {detailStates.map((state) => {
                const stateObj = gppMap[state] || {};
                const orderedFields = fieldsForState(state);

                return (
                  <div key={state} className="sfp__gpp-state-detail">
                    <span className="sfp__gpp-state-label" title={state}>{GPP_STATE_NAMES[state] || state.toLowerCase()}</span>
                    <div className="sfp__gpp-fields">
                      {orderedFields.map((field) => {
                        let usnatNote = null;
                        if (normalizeStateCode(state) === "US") {
                          usnatNote =
                            viewMode === "table"
                              ? usnatTableFieldNote(field, normalizeStateCode(geoStates?.[0]))
                              : GPP_USNAT_FIELD_NOTES[field];
                        }
                        return (
                        <div key={field} className="sfp__gpp-field-row">
                          <span className="sfp__gpp-field-label">
                            {GPP_FIELD_SHORT[field] || field}
                            {usnatNote && (
                              <Tooltip content={usnatNote} position="top">
                                <span className="sfp__gpp-field-note" aria-label={usnatNote}> *</span>
                              </Tooltip>
                            )}
                          </span>
                          <StatusPills
                            size="sm"
                            label={`${GPP_STATE_NAMES[state] || state} ${GPP_FIELD_SHORT[field]}`}
                            tokenFor={(sk) => stateObj[field]?.[sk] || `gpp|${state}|${field}|${sk}`}
                            selectedSet={selectedSet}
                            onToggle={onTogglePills}
                          />
                        </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SchemaFilterPanel({
  schemaFilterMeta,
  selectedSchemaTokens,
  onChange,
  geoStates,
  viewMode,
}) {
  const [expandedFamilies, setExpandedFamilies] = useState(new Set());
  const { tokens } = schemaFilterMeta;

  const selectedSet = useMemo(
    () => new Set(selectedSchemaTokens),
    [selectedSchemaTokens]
  );

  useEffect(() => {
    setExpandedFamilies((prev) => {
      const next = new Set(prev);
      let changed = false;
      const allFamilies = [...FAMILY_CONFIG.map(f => f.key), "gpp"];
      allFamilies.forEach((key) => {
        const ft = familyTokens(tokens, key);
        const hasSelected = ft.some((t) => selectedSchemaTokens.includes(t));
        if (!next.has(key) && hasSelected) {
          next.add(key);
          changed = true;
        } else if (next.has(key) && !hasSelected) {
          next.delete(key);
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [selectedSchemaTokens, tokens]);

  function add(toAdd) {
    const next = new Set([...selectedSchemaTokens, ...toAdd]);
    onChange([...next]);
  }

  function remove(toRemove) {
    const removeSet = new Set(toRemove);
    onChange(selectedSchemaTokens.filter((t) => !removeSet.has(t)));
  }

  function replaceStatus(toAdd, toRemove) {
    const removeSet = new Set(toRemove);
    const kept = selectedSchemaTokens.filter((t) => !removeSet.has(t));
    onChange([...new Set([...kept, ...toAdd])]);
  }

  function toggleFamily(familyKey) {
    const ft = familyTokens(tokens, familyKey);
    const isOn = expandedFamilies.has(familyKey);
    const hasTokens = ft.some((t) => selectedSet.has(t));

    if (isOn) {
      if (hasTokens) remove(ft);
      setExpandedFamilies((prev) => {
        const next = new Set(prev);
        next.delete(familyKey);
        return next;
      });
      return;
    }

    setExpandedFamilies((prev) => {
      const next = new Set(prev);
      next.add(familyKey);
      return next;
    });

    if (familyKey === "gpp") {
      const relevantStates =
        viewMode === "table"
          ? new Set(["US"])
          : Array.isArray(geoStates) && geoStates.length > 0
            ? new Set(["US", ...geoStates.map(crawlStateToGppState)])
            : null;

      const saleOptedOut = ft.filter((t) => {
        const parsed = parseSchemaToken(t);
        return parsed?.family === "gpp" && parsed.field === "SaleOptOut" && parsed.status === "opted_out";
      });
      const scoped = relevantStates
        ? saleOptedOut.filter((t) => relevantStates.has(normalizeStateCode(parseSchemaToken(t).state)))
        : saleOptedOut;
      add(scoped.length > 0 ? scoped : saleOptedOut);
      return;
    }

    const toAdd = statusTokens(ft, "opted_out");
    add(toAdd.length > 0 ? toAdd : ft);
  }

  function toggleStatusPills(subset, allOn, siblingTokens) {
    if (viewMode === "table" && !allOn && siblingTokens?.length > 0) {
      replaceStatus(subset, siblingTokens);
      return;
    }
    if (allOn) remove(subset);
    else add(subset);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
      {FAMILY_CONFIG.map(({ key, label, icon }) => {
        const ft = familyTokens(tokens, key);
        const isOn = expandedFamilies.has(key);
        const card = (
          <div
            className={`sfp__family-card ${isOn ? "sfp__family-card--on" : ""}`}
            style={{ margin: 0, boxSizing: "border-box", overflow: "hidden", width: "100%" }}
          >
            <div className="sfp__family-header" style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <div className="sfp__family-name">
                <Tooltip content={FAMILY_DESCRIPTIONS[key]} position="top">
                  <span className="sfp__family-label" style={{ whiteSpace: "normal", wordBreak: "break-word", overflowWrap: "anywhere", display: "block" }}>
                    {icon} {label}
                  </span>
                </Tooltip>
                {key === "usps" && isOn && (
                  <Tooltip content={USPS_WARNING} position="top">
                    <span role="img" aria-label={USPS_WARNING} style={{ display: "block", cursor: "help" }}>
                      <WarningIcon />
                    </span>
                  </Tooltip>
                )}
              </div>
              <div style={{ flexShrink: 0 }}>
                <PowerToggle
                  on={isOn}
                  onClick={() => toggleFamily(key)}
                  label={label}
                />
              </div>
            </div>
            {isOn && (
              <StatusPills
                tokenFor={(sk) => statusTokens(ft, sk)[0]}
                label={label}
                selectedSet={selectedSet}
                onToggle={toggleStatusPills}
                descriptions={key === "wellKnown" ? WELL_KNOWN_DESCRIPTIONS : STATUS_DESCRIPTIONS}
              />
            )}
          </div>
        );
        return (
          <Fragment key={key}>
            {card}
            {key === "optanonConsent" && (
              <GppCard
                tokens={familyTokens(tokens, "gpp")}
                selectedSet={selectedSet}
                onToggleFamily={toggleFamily}
                onAdd={add}
                onRemove={remove}
                onReplace={replaceStatus}
                onTogglePills={toggleStatusPills}
                isOn={expandedFamilies.has("gpp")}
                geoStates={geoStates}
                viewMode={viewMode}
              />
            )}
          </Fragment>
        );
      })}

    </div>
  );
}