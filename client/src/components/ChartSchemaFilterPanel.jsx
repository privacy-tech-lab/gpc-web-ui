import { useEffect, useMemo, useRef, useState } from "react";
import { parseSchemaToken, COMPLIANCE_RESULTS, RESULT_MODES, RESULT_MODE_LABELS } from "../utils/schemaClassification.js";
import Tooltip from "./Tooltip.jsx";
import SchemaFilterPanel from "./SchemaFilterPanel.jsx";

const SPECIAL_KEYS = new Set(Object.values(COMPLIANCE_RESULTS));

const COMPLIANCE_SECTION_DESCRIPTION =
  "Overall result per site, based on GPP and OptanonConsent and checked against the Well-Known file. USPS is not counted.";
const PRIVACY_SECTION_DESCRIPTION =
  "Individual signals. GPP and OptanonConsent are technical evidence, Well-Known is the site's own declaration, and USPS is shown for reference only.";

const SECTION_TITLE_STYLE = {
  margin: "0 0 8px",
  cursor: "help",
  fontSize: "0.8rem",
  fontWeight: 700,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
};


const TECHNICAL_SECTION_DESCRIPTION =
  "Result based only on the GPP and OptanonConsent signals, before comparing with the Well-Known file. USPS is not counted.";
const TECHNICAL_INCONCLUSIVE_DESCRIPTION =
  "The GPP and OptanonConsent evidence conflicts, or neither is conclusive.";

const SPECIAL_DESCRIPTIONS = {
  [COMPLIANCE_RESULTS.OPTED_OUT]:
    "The conclusive evidence shows the site opted the user out.",
  [COMPLIANCE_RESULTS.DID_NOT_OPT_OUT]:
    "The conclusive evidence shows the site did not opt the user out.",
  [COMPLIANCE_RESULTS.INCONCLUSIVE]:
    "The evidence conflicts, either between signals or with what the Well-Known file declares.",
  [COMPLIANCE_RESULTS.NONE]:
    "No conclusive evidence either way.",
};

const SPECIAL_ICONS = {
  [COMPLIANCE_RESULTS.OPTED_OUT]: "✅",
  [COMPLIANCE_RESULTS.DID_NOT_OPT_OUT]: "❌",
  [COMPLIANCE_RESULTS.INCONCLUSIVE]: "➖",
  [COMPLIANCE_RESULTS.NONE]: "⊘",
};

function PowerToggle({ on, onClick, label }) {
  return (
    <button
      className={`sfp__power-toggle ${on ? "sfp__power-toggle--on" : ""}`}
      onClick={onClick}
      aria-pressed={on}
      aria-label={`${label}: ${on ? "on" : "off"}`}
      title={on ? "Click to turn off" : "Click to turn on"}
    >
      <span className="sfp__power-thumb" />
    </button>
  );
}

export default function ChartSchemaFilterPanel({
  seriesOptions,
  selectedSeries,
  selectedStates,
  onToggle,
  viewMode,
  loading = false,
  resultMode = RESULT_MODES.OVERALL,
  onResultModeChange,
}) {
  const technical = resultMode === RESULT_MODES.TECHNICAL;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (e) => { if (!menuRef.current?.contains(e.target)) setMenuOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const selectedSet = useMemo(
    () => new Set(selectedSeries),
    [selectedSeries]
  );

  const specialOptions = useMemo(
    () => seriesOptions.filter((o) => SPECIAL_KEYS.has(o.key)),
    [seriesOptions]
  );

  const schemaTokenOptions = useMemo(
    () => seriesOptions.filter((o) => !SPECIAL_KEYS.has(o.key) && parseSchemaToken(o.key)),
    [seriesOptions]
  );

  const schemaFilterMeta = useMemo(() => {
    const tokens = schemaTokenOptions.map((o) => o.key);
    const labels = {};
    const descriptions = {};
    schemaTokenOptions.forEach((o) => {
      labels[o.key] = o.label;
      descriptions[o.key] = o.description;
    });
    return { tokens, labels, descriptions };
  }, [schemaTokenOptions]);

  const selectedSchemaTokens = useMemo(
    () => schemaTokenOptions.map((o) => o.key).filter((k) => selectedSet.has(k)),
    [schemaTokenOptions, selectedSet]
  );

  function handleSchemaTokenChange(newTokens) {
    const schemaKeySet = new Set(schemaTokenOptions.map((o) => o.key));
    const kept = selectedSeries.filter((k) => !schemaKeySet.has(k));
    const nextSchemaKeys = newTokens.filter((k) => schemaKeySet.has(k));
    const merged = [...kept, ...nextSchemaKeys];
    
    const prev = new Set(selectedSeries);
    const next = new Set(merged);
    schemaKeySet.forEach((k) => {
      if (prev.has(k) !== next.has(k)) onToggle(k);
    });
  }

  return (
    <div className="csfp" style={{ width: "100%", boxSizing: "border-box" }}>
      <div className="csfp__header">
        <strong className="csfp__title">
          {viewMode === "table" ? "Table Filters" : "Chart Filters"}
        </strong>
      </div>

      {specialOptions.length > 0 && (
        <div className="csfp__specials-section" style={{ padding: "8px 0 12px" }}>
          <div ref={menuRef} className="csfp__result-title">
            <Tooltip content={technical ? TECHNICAL_SECTION_DESCRIPTION : COMPLIANCE_SECTION_DESCRIPTION} position="top">
              <h4 style={{ ...SECTION_TITLE_STYLE, margin: 0 }}>{RESULT_MODE_LABELS[resultMode]}s</h4>
            </Tooltip>
            <button
              type="button"
              className="csfp__result-arrow"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Switch between Compliance Result and Technical Result"
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? "▴" : "▾"}
            </button>
            {menuOpen && (
              <div className="csfp__result-menu" role="menu">
                {Object.values(RESULT_MODES).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="menuitemradio"
                    aria-checked={mode === resultMode}
                    className={`csfp__result-option${mode === resultMode ? " csfp__result-option--on" : ""}`}
                    onClick={() => { onResultModeChange?.(mode); setMenuOpen(false); }}
                  >
                    {RESULT_MODE_LABELS[mode]}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="csfp__specials-list">
            {specialOptions.map((opt) => {
              const active = selectedSet.has(opt.key);
              
              const icon = SPECIAL_ICONS[opt.key];
              const label = opt.label;

              return (
                <div
                  key={opt.key}
                  className={`sfp__family-card ${active ? "sfp__family-card--on" : ""}`}
                  style={{ cursor: "pointer", margin: 0, boxSizing: "border-box", overflow: "hidden", width: "100%" }}
                  onClick={() => onToggle(opt.key)}
                >
                <div className="sfp__family-header" style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <div style={{ flex: "1 1 0%", minWidth: 0 }}>
                      <Tooltip content={(technical && opt.key === COMPLIANCE_RESULTS.INCONCLUSIVE ? TECHNICAL_INCONCLUSIVE_DESCRIPTION : SPECIAL_DESCRIPTIONS[opt.key]) || opt.description} position="top">
                        <span className="sfp__family-label" style={{ whiteSpace: "normal", wordBreak: "break-word", overflowWrap: "anywhere", display: "block" }}>
                          <span>{icon}</span> {label}
                        </span>
                      </Tooltip>
                    </div>
                    <div style={{ flexShrink: 0 }}>
                      <PowerToggle
                        on={active}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggle(opt.key);
                        }}
                        label={label}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="csfp__schema-panel" style={{ width: "100%" }}>
        <Tooltip content={PRIVACY_SECTION_DESCRIPTION} position="top">
          <h4 style={SECTION_TITLE_STYLE}>Privacy Signals</h4>
        </Tooltip>
        <SchemaFilterPanel
          schemaFilterMeta={schemaFilterMeta}
          selectedSchemaTokens={selectedSchemaTokens}
          geoStates={selectedStates}
          onChange={handleSchemaTokenChange}
          viewMode={viewMode}
        />
      </div>
    </div>
  );
}