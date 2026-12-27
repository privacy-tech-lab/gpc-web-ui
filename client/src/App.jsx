import { useEffect, useMemo, useState, useRef, lazy, Suspense } from "react";
import Papa from "papaparse";
import "./App.css";
import ReasonTrendsChart from "./ReasonTrendsChart.jsx";
import NJIssuePage from "./components/NJIssuePage.jsx";
import SideNav from "./components/SideNav.jsx";
import LearnMore from "./components/LearnMore.jsx";
import {
  loadDataset,
  preloadAllDatasets,
  datasetCache,
  ensureColumns,
  isDeferredColumn,
} from "./utils/datasetCache.js";
import { formatStateLabel, crawlStateToGppState } from "./utils/stateLabels.js";

const BeforeAfterBreakdown = lazy(
  () => import("./components/BeforeAfterBreakdown.jsx"),
);

function ChartIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" fill="currentColor" viewBox="0 0 16 16">
      <path d="M0 0h1v15h15v1H0V0zm14.817 3.113a.5.5 0 0 1 .07.704l-4.5 5.5a.5.5 0 0 1-.74.037L7.06 6.767l-3.656 5.027a.5.5 0 0 1-.808-.588l4-5.5a.5.5 0 0 1 .758-.06l2.609 2.61 4.15-5.073a.5.5 0 0 1 .704-.07z" />
    </svg>
  );
}

function PieIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" fill="currentColor" viewBox="0 0 16 16">
      <path d="M15.985 8.5H8.207l5.5 5.5a8 8 0 0 0 2.278-5.5zM14.972 7A7.001 7.001 0 0 0 9 1.028v6.972h5.972zM8 1.028V8l.5.5H15.5A8 8 0 1 0 8 1.028zM7.5 9V1.028A8 8 0 1 0 13.73 14.5L7.5 9z" />
    </svg>
  );
}

function TableIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" fill="currentColor" viewBox="0 0 16 16">
      <path d="M0 2a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H1a1 1 0 0 1-1-1V2zm1 2v2h3V4H1zm4 0v2h3V4H5zm4 0v2h3V4H9zm4 0v2h2V4h-2zM1 7v2h3V7H1zm4 0v2h3V7H5zm4 0v2h2V7h-2zm-12 3v2h3v-2H1zm4 0v2h3v-2H5zm4 0v2h3v-2H9zm4 0v2h2v-2h-2z" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" fill="currentColor" viewBox="0 0 16 16">
      <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z" />
      <path d="m8.93 6.588-2.29.287-.082.38.45.083c.294.07.352.176.288.469l-.738 3.468c-.194.897.105 1.319.808 1.319.545 0 1.178-.252 1.465-.598l.088-.416c-.2.176-.492.246-.686.246-.275 0-.375-.193-.304-.533L8.93 6.588zM9 4.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0z" />
    </svg>
  );
}

function CautionIcon({ size = 14 }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      fill="#b45309"
      viewBox="0 0 16 16"
      style={{ display: "block" }}
    >
      <path d="M8.982 1.566a1.13 1.13 0 0 0-1.964 0L.165 13.233c-.457.778.091 1.767.982 1.767h13.706c.891 0 1.439-.99.982-1.767zM8 5c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 5.995A.905.905 0 0 1 8 5zm.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2z" />
    </svg>
  );
}

function USPSNotice({ marginTop = 16, onLearnMore }) {
  return (
    <div
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        marginTop,
        padding: "8px 12px",
        background: "#fffbeb",
        border: "1px solid #fde68a",
        borderRadius: "8px",
        fontSize: "13px",
        color: "#92400e",
        width: "fit-content",
      }}
    >
      <CautionIcon size={16} />
      <span>
        USPS does not impact compliance result.{" "}
        <button
          type="button"
          onClick={onLearnMore}
          style={{
            padding: 0,
            background: "none",
            border: 0,
            font: "inherit",
            fontWeight: 600,
            color: "inherit",
            textDecoration: "underline",
            cursor: "pointer",
          }}
        >
          Learn why.
        </button>
      </span>
    </div>
  );
}

function NJIPNotice({ onClick }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        marginTop: "16px",
        padding: "8px 12px",
        background: "#fffbeb",
        border: "1px solid #fde68a",
        borderRadius: "8px",
        fontSize: "13px",
        color: "#92400e",
        cursor: "pointer",
        width: "fit-content",
      }}
    >
      <CautionIcon size={16} />
      <span>
        The NJ/NY data was collected with a NJ VPN that has a NY IP.{" "}
        <span style={{ textDecoration: "underline", fontWeight: "600" }}>
          Click here to learn more.
        </span>
      </span>
    </div>
  );
}

function LazyOnView({ children, fallback = null, rootMargin = "200px" }) {
  const ref = useRef(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (show || !ref.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setShow(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [show, rootMargin]);

  return <div ref={ref}>{show ? children : fallback}</div>;
}

import Tooltip from "./components/Tooltip";
import { renderJSONCell } from "./utils/renderJSONCell";
import {
  SCHEMA_CLASSIFICATION_COLUMN,
  getSchemaClassificationForRow,
  COMPLIANCE_RESULTS,
  RESULT_MODES,
  RESULT_MODE_LABELS,
  getResultForMode,
  schemaMatchesToken,
} from "./utils/schemaClassification.js";
import datasetsManifest from "./generated/datasets.json";

const PAGE_SIZE = 10;

// Both lists are derived from the datasets found in public/ (via the generated
// src/generated/datasets.json), so adding a crawl never requires editing this file.
const STATE_MONTHS = Object.fromEntries(
  Object.entries(datasetsManifest.periodsByState).map(([state, periods]) => [
    state,
    periods.map((period) => period.key),
  ]),
);

const TIME_PERIODS = (() => {
  const byKey = new Map();
  for (const periods of Object.values(datasetsManifest.periodsByState)) {
    for (const period of periods) {
      if (!byKey.has(period.key)) byKey.set(period.key, period);
    }
  }
  return [...byKey.values()]
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map(({ key, label }) => ({ key, label }));
})();

const CATEGORY_DESCRIPTIONS = {
  compliance: "Shows whether a website honors privacy signals and explains any compliance issues.",
  usps: "US Privacy String cookie and API settings for state privacy preferences.",
  optanon: "OneTrust consent cookie settings before and after privacy signals are sent.",
  wellknown: "Checks if a site has an official file announcing its privacy choices.",
  gpp: "Global Privacy Platform data showing state-by-state privacy preferences.",
  other: "General website details like domain names, scan times, and network data.",
};

const AVAILABLE_STATES = datasetsManifest.states;
const DEFAULT_STATE = AVAILABLE_STATES.includes("CA")
  ? "CA"
  : (AVAILABLE_STATES[0] ?? "CA");
/** Default period for a state: its most recent crawl (periods are sorted chronologically). */
function getDefaultPeriodKey(state) {
  const periods = datasetsManifest.periodsByState[state] || [];
  return periods.at(-1)?.key ?? "";
}

const DEFAULT_PERIOD = getDefaultPeriodKey(DEFAULT_STATE);

function findPeriod(state, key) {
  return (datasetsManifest.periodsByState[state] || []).find(
    (period) => period.key === key,
  );
}

const TECHNICAL_RESULT_DESCRIPTION =
  "Result based only on the GPP and OptanonConsent signals, before comparing with the Well-Known file.";

// Synthetic columns computed from the classification cell, not in the data file.
const COMPLIANCE_RESULT_COLUMN = RESULT_MODE_LABELS[RESULT_MODES.OVERALL];
const TECHNICAL_RESULT_COLUMN = RESULT_MODE_LABELS[RESULT_MODES.TECHNICAL];
const RESULT_COLUMN_MODES = {
  [COMPLIANCE_RESULT_COLUMN]: RESULT_MODES.OVERALL,
  [TECHNICAL_RESULT_COLUMN]: RESULT_MODES.TECHNICAL,
};
const isResultColumn = (column) => column in RESULT_COLUMN_MODES;
const resultForColumn = (schema, column) => getResultForMode(schema, RESULT_COLUMN_MODES[column]) || "";

// Order of the Compliance Status group in Edit Columns.
function complianceColumnRank(column) {
  const lower = column.toLowerCase();
  if (column === COMPLIANCE_RESULT_COLUMN) return 0;
  if (column === TECHNICAL_RESULT_COLUMN) return 1;
  if (lower === SCHEMA_CLASSIFICATION_COLUMN.toLowerCase()) return 2;
  if (lower === "site is null" || lower === "site_isnull") return 3;
  return 4;
}

function getColumnDisplayName(column, friendlyNames) {
  if (column === SCHEMA_CLASSIFICATION_COLUMN) return "Compliance Classification";
  return friendlyNames[column] || column;
}

function normalizeKey(str) {
  return String(str || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function getColumnDescription(columnKey, friendlyName, descriptions) {
  if (columnKey === TECHNICAL_RESULT_COLUMN) return TECHNICAL_RESULT_DESCRIPTION;
  if (!descriptions) return "";

  const targetKey1 = normalizeKey(columnKey);
  const targetKey2 = normalizeKey(friendlyName);

  for (const [key, desc] of Object.entries(descriptions)) {
    const normKey = normalizeKey(key);
    if (normKey && (normKey === targetKey1 || normKey === targetKey2)) {
      return desc;
    }
  }
  return "";
}

const STRUCTURED_COLUMNS = new Set([
  "urlclassification",
  "third_party_urls",
  "unique_ad_networks",
  "decoded_gpp_before_gpc",
  "decoded_gpp_after_gpc",
  SCHEMA_CLASSIFICATION_COLUMN.toLowerCase(),
]);

const isStateSensitiveSeries = (key) => {
  if (typeof key !== "string") return false;
  const lower = key.toLowerCase();
  const stateSensitivePrefixes = ["gpp", "usps", "optanon", "well_known", "well-known"];
  return stateSensitivePrefixes.some(
    (prefix) => lower === prefix || lower.startsWith(`${prefix}|`) || lower.startsWith(`${prefix}_`)
  );
};

function buildPath(periodEntry, state) {
  if (!periodEntry) return null;
  return `/${state}/${periodEntry.file}`;
}

function getRowSearchValue(row) {
  return String(row?.["Site URL"] ?? row?.domain ?? row?.site ?? "")
    .trim()
    .toLowerCase();
}

const isSiteUrlColumn = (column) => {
  const rawLower = String(column || "").toLowerCase();
  return rawLower === "site url" || rawLower === "site" || rawLower === "domain";
};

const getParam = (keys, fallback) => {
  if (typeof window === "undefined") return fallback;
  const params = new URLSearchParams(window.location.search);
  for (const k of keys) {
    if (params.has(k)) return params.get(k);
  }
  return fallback;
};

const getArrayParam = (keys, fallback) => {
  if (typeof window === "undefined") return fallback;
  const params = new URLSearchParams(window.location.search);
  for (const k of keys) {
    const val = params.get(k);
    if (val)
      return val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
  }
  return fallback;
};

const OVERVIEW_CARDS = [
  {
    id: "trends",
    Icon: ChartIcon,
    title: "Trends Chart",
    bullets: [
      "Track historical GPC compliance trends over time",
      "Compare response rates across US states (CA, CT, CO, NJ/NY)",
      "Filter graphs by compliance status or violation reasons",
    ],
  },
  {
    id: "gpp",
    Icon: PieIcon,
    title: "GPC Breakdown",
    bullets: [
      "Compare privacy compliance before and after GPC signals",
      "Examine GPP string segments and US Privacy Strings (USPS)",
      "Monitor changes in Optanon / OneTrust consent cookies",
    ],
  },
  {
    id: "table",
    Icon: TableIcon,
    title: "Data Table",
    bullets: [
      "Search and query specific site URLs across datasets",
      "Customize visible columns for targeted research",
      "Export custom-filtered web crawl data to CSV format",
    ],
  },
  {
    id: "learn",
    Icon: InfoIcon,
    title: "Learn More",
    bullets: [
      "Find out what GPC is and how sites honor it",
      "See how we crawl sites and classify results",
      "Read about state privacy laws and who we are",
    ],
  },
];

function App() {
  const hasSearchDeepLink = Boolean(getParam(["search", "url", "domain", "site"], ""));
  const [viewMode, setViewMode] = useState(() => (hasSearchDeepLink ? "table" : "graph"));
  const [showOverview, setShowOverview] = useState(() => !hasSearchDeepLink);
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  // Bumped when deferred (very large) columns finish loading into the cached rows.
  const [columnsVersion, setColumnsVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(() => {
    const p = parseInt(getParam(["page"], "1"), 10);
    return isNaN(p) || p < 1 ? 1 : p;
  });
  const [selectedTimePeriod, setSelectedTimePeriod] = useState(() =>
    getParam(["period"], DEFAULT_PERIOD),
  );
  const [searchQuery, setSearchQuery] = useState(() =>
    getParam(["search", "url", "domain", "site"], ""),
  );
  const hasScrolledToSearch = useRef(false);
  const [selectedState, setSelectedState] = useState(() =>
    getParam(["state"], DEFAULT_STATE),
  );
  const [descriptionsOfColumns, setDescriptionsOfColumns] = useState({});
  const [headerFriendlyNames, setHeaderFriendlyNames] = useState({});
  const [visibleColumns, setVisibleColumns] = useState([]);
  // Drag-and-drop column reordering: the column being dragged and the one it is over.
  const [dragColumn, setDragColumn] = useState(null);
  const [dropColumn, setDropColumn] = useState(null);
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const [activeChart, setActiveChart] = useState("trends");
  const [pendingScrollId, setPendingScrollId] = useState(null);
  const [showLearn, setShowLearn] = useState(false);
  const [activeLearnSection, setActiveLearnSection] = useState(null);
  // Where to scroll after returning from the NJ issue page.
  const njReturnId = useRef(null);

  const pickerBtnRef = useRef(null);
  const pickerPanelRef = useRef(null);

  const [graphSelectedSeries, setGraphSelectedSeries] = useState(() =>
    getArrayParam(["cseries"], [COMPLIANCE_RESULTS.OPTED_OUT]),
  );
  const [tableSelectedSeries, setTableSelectedSeries] = useState(() =>
    getArrayParam(["tseries"], []),
  );
  const [selectedStates, setSelectedStates] = useState(() =>
    getArrayParam(["cstates"], ["CA"]),
  );
  const [chartType, setChartType] = useState(() => getParam(["ctype"], "line"));
  // Shared by the chart and the table: overall Compliance Result or Technical Result.
  const [resultMode, setResultMode] = useState(() =>
    getParam(["result"], "") === RESULT_MODES.TECHNICAL ? RESULT_MODES.TECHNICAL : RESULT_MODES.OVERALL
  );
  const [expandedFilterCategories, setExpandedFilterCategories] = useState({});
  // { column, direction: "asc" | "desc" } or null for the dataset's original order.
  const [sortConfig, setSortConfig] = useState(null);
  const [screen, setScreen] = useState(() => getParam(["screen"], "app"));

  useEffect(() => {
    preloadAllDatasets();
  }, []);

  function goToNJIssuePage(returnId) {
    if (typeof window === "undefined") return;
    // Some callers pass a click event, so only keep string ids.
    njReturnId.current = typeof returnId === "string" ? returnId : null;
    const params = new URLSearchParams(window.location.search);
    params.set("screen", "nj-issue");
    const newUrl = window.location.pathname + "?" + params.toString();
    window.history.pushState({ screen: "nj-issue" }, "", newUrl);
    setScreen("nj-issue");
    window.scrollTo(0, 0);
  }

  function goBackFromNJIssue() {
    if (typeof window === "undefined") {
      setScreen("app");
      return;
    }
    window.history.back();
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    function handlePopState() {
      const nextScreen = getParam(["screen"], "app");
      setScreen(nextScreen);
      if (nextScreen === "app" && njReturnId.current) {
        setPendingScrollId(njReturnId.current);
        njReturnId.current = null;
      }
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function goToSection(sectionId) {
    // "learn" is the page itself; "learn-..." ids are its subsections.
    if (sectionId === "learn" || sectionId.startsWith("learn-")) {
      setShowOverview(false);
      setShowLearn(true);
      setPendingScrollId(sectionId === "learn" ? "page-top" : sectionId);
      return;
    }
    setShowLearn(false);
    switch (sectionId) {
      case "overview":
        setShowOverview(true);
        setPendingScrollId("section-overview");
        break;
      case "trends":
        setShowOverview(false);
        setViewMode("graph");
        setActiveChart("trends");
        setPendingScrollId("section-trends");
        break;
      case "gpp":
        setShowOverview(false);
        setViewMode("graph");
        setActiveChart("gpp");
        setPendingScrollId("section-gpp");
        break;
      case "table":
        setShowOverview(false);
        setViewMode("table");
        setTableSelectedSeries((prev) => prev.filter((key) => !isStateSensitiveSeries(key)));
        setExpandedFilterCategories({});
        setPendingScrollId("page-top");
        break;
      default:
        break;
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      import("./components/BeforeAfterBreakdown.jsx")
        .then(() => console.log("BeforeAfterBreakdownChart preloaded in background"))
        .catch((err) => console.warn("Background preload of GPP bundle failed:", err));
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!showOverview) {
      const resizeTimer = setTimeout(() => {
        window.dispatchEvent(new Event("resize"));
      }, 80);
      return () => clearTimeout(resizeTimer);
    }
  }, [showOverview]);

  useEffect(() => {
    if (!pendingScrollId) return;
    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const target = document.getElementById(pendingScrollId);
        // A link to a single FAQ entry should show its answer.
        if (target?.tagName === "DETAILS") target.open = true;
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
        setPendingScrollId(null);
      });
    });
    return () => cancelAnimationFrame(raf1);
  }, [pendingScrollId, viewMode, activeChart, showOverview, showLearn]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        showColumnPicker &&
        pickerPanelRef.current &&
        !pickerPanelRef.current.contains(event.target) &&
        pickerBtnRef.current &&
        !pickerBtnRef.current.contains(event.target)
      ) {
        setShowColumnPicker(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showColumnPicker]);

  const activeSectionId = showOverview
    ? "overview"
    : showLearn
      ? "learn"
      : viewMode === "table"
      ? "table"
      : activeChart === "gpp"
        ? "gpp"
        : "trends";

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);

    if (currentPage !== 1) params.set("page", currentPage);
    else params.delete("page");

    if (selectedState !== DEFAULT_STATE) params.set("state", selectedState);
    else params.delete("state");

    params.set("period", selectedTimePeriod);

    if (resultMode === RESULT_MODES.TECHNICAL) params.set("result", resultMode);
    else params.delete("result");

    if (searchQuery) params.set("search", searchQuery);
    else {
      params.delete("search");
      params.delete("url");
      params.delete("domain");
      params.delete("site");
    }

    const newRelativePathQuery =
      window.location.pathname + "?" + params.toString();
    const finalUrl = params.toString()
      ? newRelativePathQuery
      : window.location.pathname;

    if (finalUrl !== window.location.pathname + window.location.search) {
      window.history.replaceState(null, "", finalUrl);
    }
  }, [currentPage, selectedState, selectedTimePeriod, searchQuery, resultMode]);

  const allowedTimePeriods = useMemo(
    () => datasetsManifest.periodsByState[selectedState] || [],
    [selectedState],
  );

  const currentPeriodEntry = useMemo(
    () => findPeriod(selectedState, selectedTimePeriod),
    [selectedState, selectedTimePeriod],
  );

  const filePath = useMemo(
    () => buildPath(currentPeriodEntry, selectedState),
    [currentPeriodEntry, selectedState],
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/descriptions_of_columns.json")
      .then((res) => res.ok ? res.json() : Promise.reject(new Error("Failed to load descriptions_of_columns.json")))
      .then((data) => { if (!cancelled && data && typeof data === "object") setDescriptionsOfColumns(data); })
      .catch((err) => console.warn("Failed to load column descriptions:", err));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/header_friendly_names.json")
      .then((res) => res.ok ? res.json() : Promise.reject(new Error("Failed to load header_friendly_names.json")))
      .then((data) => { if (!cancelled && data && typeof data === "object") setHeaderFriendlyNames(data); })
      .catch((err) => console.warn("Failed to load header friendly names:", err));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const periods = datasetsManifest.periodsByState[selectedState] || [];
    const hasMatch = periods.some((period) => period.key === selectedTimePeriod);
    if (!hasMatch && periods.length > 0) {
      setSelectedTimePeriod(getDefaultPeriodKey(selectedState));
      setCurrentPage(1);
    }
  }, [selectedState, selectedTimePeriod]);

  useEffect(() => {
    if (viewMode === "table") {
      setTableSelectedSeries((prevSeries) =>
        prevSeries.filter((key) => !isStateSensitiveSeries(key))
      );
      setExpandedFilterCategories((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((cat) => {
          if (["gpp", "usps", "optanon", "well_known"].includes(cat.toLowerCase())) {
            next[cat] = false;
          }
        });
        return next;
      });
    }
  }, [viewMode]);

  useEffect(() => {
    setTableSelectedSeries((prevSeries) =>
      prevSeries.filter((key) => {
        if (isStateSensitiveSeries(key)) {
          const parts = key.split("|");
          if (parts.length >= 2) {
            const keyState = parts[1];
            return keyState === crawlStateToGppState(selectedState) || keyState === "US" || keyState === "usnat";
          }
          return false;
        }
        const parts = key.split("|");
        if (parts.length >= 2) {
          const keyState = parts[1];
          if (
            AVAILABLE_STATES.map(crawlStateToGppState).includes(keyState) &&
            keyState !== crawlStateToGppState(selectedState)
          ) {
            return false;
          }
        }
        return true;
      })
    );
    setExpandedFilterCategories({});
  }, [selectedState]);

  useEffect(() => {
    let cancelled = false;

    if (!filePath || !currentPeriodEntry) {
      setError("No dataset available for the selected state and time period.");
      setLoading(false);
      return;
    }

    const cacheKey = `${selectedState}_${selectedTimePeriod}`;
    if (datasetCache.has(cacheKey)) {
      const cached = datasetCache.get(cacheKey);
      setHeaders(cached.headers);
      setRows(cached.rows);
      setError("");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    loadDataset(selectedState, currentPeriodEntry)
      .then((data) => {
        if (cancelled) return;
        if (data) {
          setHeaders(data.headers);
          setRows(data.rows);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedState, selectedTimePeriod, currentPeriodEntry, filePath]);

  useEffect(() => {
    if (!loading && searchQuery && !hasScrolledToSearch.current) {
      const table = document.getElementById("table-wrapper");
      if (table) {
        setTimeout(() => {
          table.scrollIntoView({ behavior: "smooth", block: "start" });
          hasScrolledToSearch.current = true;
        }, 100);
      }
    }
  }, [loading, searchQuery]);

  const displayHeaders = useMemo(() => {
    let baseHeaders = [];
    if (headers.length > 0) {
      baseHeaders = [...headers];
    } else if (rows.length > 0) {
      baseHeaders = Object.keys(rows[0]);
    }

    if (baseHeaders.length > 0) {
      [COMPLIANCE_RESULT_COLUMN, TECHNICAL_RESULT_COLUMN].forEach((column) => {
        if (!baseHeaders.includes(column)) baseHeaders.push(column);
      });
    }
    return baseHeaders;
  }, [headers, rows]);

  useEffect(() => {
    if (displayHeaders.length === 0) return;
    // Compliance Result and Compliance Classification, whichever filter is active.
    const defaultColumns = displayHeaders.includes(COMPLIANCE_RESULT_COLUMN)
      ? [COMPLIANCE_RESULT_COLUMN, ...(displayHeaders.includes(SCHEMA_CLASSIFICATION_COLUMN) ? [SCHEMA_CLASSIFICATION_COLUMN] : [])]
      : [displayHeaders[0]];
    // Keep the user's column selection across state/period switches; drop
    // columns missing from the new dataset, and fall back to the default
    // only on first load or if nothing valid remains.
    setVisibleColumns((prev) => {
      const valid = prev.filter((c) => displayHeaders.includes(c));
      return valid.length > 0 ? valid : defaultColumns;
    });
  }, [displayHeaders]);

  const hasSchemaColumn = displayHeaders.includes(SCHEMA_CLASSIFICATION_COLUMN);
  const schemaModeUnavailable = !hasSchemaColumn;

  useEffect(() => { if (schemaModeUnavailable) setShowColumnPicker(false); }, [schemaModeUnavailable]);

  const rowRecords = useMemo(
    () => rows.map((row) => ({ row, schema: getSchemaClassificationForRow(row) })),
    [rows],
  );

  const schemaParseErrorCount = useMemo(
    () => rowRecords.filter((record) => record.schema.parseError).length,
    [rowRecords],
  );

  const visibleTableColumns = useMemo(() => {
    const cols = visibleColumns.length > 0 ? visibleColumns : displayHeaders;
    const siteUrlCol = displayHeaders.find(isSiteUrlColumn);
    if (siteUrlCol && !cols.includes(siteUrlCol)) {
      return [siteUrlCol, ...cols];
    }
    return cols;
  }, [visibleColumns, displayHeaders]);

  // Moves a column to the position of the column it is dropped on. Site URL stays first.
  const moveColumn = (from, to) => {
    if (!from || !to || from === to) return;
    const cols = [...visibleTableColumns];
    const fromIdx = cols.indexOf(from);
    const toIdx = cols.indexOf(to);
    if (fromIdx < 0 || toIdx < 0 || isSiteUrlColumn(from)) return;
    const [moved] = cols.splice(fromIdx, 1);
    const siteFirst = isSiteUrlColumn(cols[0]);
    cols.splice(Math.max(toIdx, siteFirst ? 1 : 0), 0, moved);
    setVisibleColumns(cols);
  };

  // Very large columns (see DEFERRED_COLUMNS) are only downloaded once shown in the table.
  useEffect(() => {
    if (!currentPeriodEntry) return;
    const deferred = visibleTableColumns.filter(isDeferredColumn);
    if (deferred.length === 0) return;
    let cancelled = false;
    ensureColumns(selectedState, currentPeriodEntry, deferred)
      .then((changed) => {
        if (changed && !cancelled) setColumnsVersion((version) => version + 1);
      })
      .catch((err) => console.warn("Failed to load table columns:", err));
    return () => {
      cancelled = true;
    };
  }, [visibleTableColumns, selectedState, currentPeriodEntry]);

  const firstStickyColumn = useMemo(() => {
    const columns = Array.isArray(visibleTableColumns) && visibleTableColumns.length > 0 ? visibleTableColumns : displayHeaders;
    return columns.length > 0 ? columns[0] : undefined;
  }, [visibleTableColumns, displayHeaders]);

  const groupedColumns = useMemo(() => {
    const categories = [
      { id: "compliance", name: "Compliance Status", columns: [] },
      { id: "usps", name: "USPS", columns: [] },
      { id: "optanon", name: "Optanon Consent Cookie", columns: [] },
      { id: "wellknown", name: "Well Known Endpoint", columns: [] },
      { id: "gpp", name: "Global Privacy Platform (GPP)", columns: [] },
      { id: "other", name: "Others", columns: [] },
    ];

    displayHeaders.forEach((column) => {
      if (isSiteUrlColumn(column)) return;

      const rawLower = column.toLowerCase();

      const friendlyLower = getColumnDisplayName(column, headerFriendlyNames).toLowerCase();
      const schemaColLower = SCHEMA_CLASSIFICATION_COLUMN.toLowerCase();

      if (
        isResultColumn(column) ||
        rawLower === schemaColLower ||
        rawLower === "site is null" ||
        rawLower === "site_isnull" ||
        rawLower.includes("compliant") ||
        rawLower.includes("compliance") ||
        rawLower.includes("reason")
      ) {
        categories[0].columns.push(column);
      } else if (
        rawLower.includes("usps") ||
        rawLower.includes("us_privacy") ||
        rawLower.startsWith("usp_") ||
        rawLower.includes("_usp_") ||
        friendlyLower.includes("usps") ||
        friendlyLower.includes("us privacy") ||
        friendlyLower.includes("usp cookie") ||
        friendlyLower.includes("usp api")
      ) {
        categories[1].columns.push(column);
      } else if (rawLower.includes("optanon") || rawLower.includes("onetrust")) {
        categories[2].columns.push(column);
      } else if (rawLower.includes("well_known") || rawLower.includes("well-known")) {
        categories[3].columns.push(column);
      } else if (rawLower.includes("gpp")) {
        categories[4].columns.push(column);
      } else {
        categories[5].columns.push(column);
      }
    });

    categories[0].columns.sort((a, b) => complianceColumnRank(a) - complianceColumnRank(b));
    return categories.filter((cat) => cat.columns.length > 0);
  }, [displayHeaders, headerFriendlyNames]);

  const filteredRecords = useMemo(() => {
    if (schemaModeUnavailable) return [];
    let base = rowRecords;

    if (tableSelectedSeries && tableSelectedSeries.length > 0) {
      const matchesSeries = ({ row, schema }, seriesKey) => {
        if (Object.values(COMPLIANCE_RESULTS).includes(seriesKey)) return getResultForMode(schema, resultMode) === seriesKey;
        return schemaMatchesToken(schema, seriesKey);
      };
      base = base.filter((record) =>
        tableSelectedSeries.every((seriesKey) => matchesSeries(record, seriesKey)),
      );
    }

    const query = String(searchQuery || "").trim().toLowerCase();
    if (query.length > 0) {
      base = base.filter(({ row }) => getRowSearchValue(row).includes(query));
    }

    if (sortConfig?.column) {
      const { column, direction } = sortConfig;
      const dir = direction === "desc" ? -1 : 1;
      const getValue = (record) => {
        const v = isResultColumn(column)
          ? resultForColumn(record.schema, column)
          : record.row?.[column];
        if (v == null) return "";
        return typeof v === "object" ? JSON.stringify(v) : String(v).trim();
      };
      const toNumber = (v) => (v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

      // Decorate once so each row's value is computed a single time, and keep the
      // original index so ties stay in their original order (stable in both directions).
      base = base
        .map((record, index) => ({ record, index, value: getValue(record) }))
        .sort((a, b) => {
          // Empty values always sink to the bottom, whichever direction is active.
          if (a.value === "" && b.value === "") return a.index - b.index;
          if (a.value === "") return 1;
          if (b.value === "") return -1;

          const an = toNumber(a.value);
          const bn = toNumber(b.value);
          const cmp = an !== null && bn !== null
            ? an - bn
            : a.value.localeCompare(b.value, undefined, { numeric: true, sensitivity: "base" });
          return cmp !== 0 ? cmp * dir : a.index - b.index;
        })
        .map(({ record }) => record);
    }
    return base;
  }, [rowRecords, schemaModeUnavailable, searchQuery, tableSelectedSeries, sortConfig, columnsVersion, resultMode]);

  const handleSortColumn = (column) => {
    setSortConfig((prev) =>
      prev?.column === column
        ? { column, direction: prev.direction === "asc" ? "desc" : "asc" }
        : { column, direction: "asc" }
    );
    setCurrentPage(1);
  };

  const filteredRows = useMemo(() => filteredRecords.map((record) => record.row), [filteredRecords]);

  const totalItems = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safeCurrentPage = Math.min(Math.max(currentPage, 1), totalPages);
  const startIndex = (safeCurrentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, totalItems);

  const pageRows = useMemo(() => filteredRows.slice(startIndex, endIndex), [filteredRows, startIndex, endIndex]);

  const handleExportFiltered = async () => {
    try {
      await ensureColumns(selectedState, currentPeriodEntry, visibleTableColumns.filter(isDeferredColumn));
      const data = filteredRows.map((row) => 
        visibleTableColumns.map((header) => {
          if (row) {
            if (isResultColumn(header)) {
              return resultForColumn(getSchemaClassificationForRow(row), header);
            }
            return row[header] != null ? String(row[header]) : "";
          }
          return "";
        })
      );
      const csv = Papa.unparse({ fields: visibleTableColumns, data });
      const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `GPC_${selectedState}_${selectedTimePeriod}_filtered.csv`;
      document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
    } catch (err) { console.error("Failed to export CSV:", err); }
  };

  const renderTableBody = () => {
    if (loading) {
      return (
        <div id="table-wrapper" role="status" aria-live="polite" style={{ padding: 16 }}>
          <h2>Loading data...</h2>
          <p>Fetching configuration and data.</p>
        </div>
      );
    }

    if (error) {
      return (
        <div id="table-wrapper" role="status" aria-live="polite" style={{ padding: 16, color: "#b00020" }}>
          <h2>Error</h2>
          <pre>{error}</pre>
        </div>
      );
    }

    if (schemaModeUnavailable) {
      return (
        <div id="table-wrapper" className="empty-state" role="status" aria-live="polite" style={{ padding: 16 }}>
          <h2>Schema classification unavailable</h2>
          <p>
            This dataset doesn&apos;t include the <code>{SCHEMA_CLASSIFICATION_COLUMN}</code> column, so it can&apos;t be classified or filtered.
          </p>
        </div>
      );
    }

    if (filteredRows.length === 0) {
      return (
        <div id="table-wrapper">
          <p style={{ padding: "16px 0" }}>No data rows.</p>
        </div>
      );
    }

    return (
      <div id="table-wrapper">
        <div id="pager">
          <div>
            {totalItems > 0 && (
              <span>Showing {startIndex + 1}-{endIndex} of {totalItems}</span>
            )}
          </div>
          <div className="pager-actions">
            <button onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={safeCurrentPage <= 1}>Previous</button>
            <span>Page {safeCurrentPage} / {totalPages}</span>
            <button onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={safeCurrentPage >= totalPages}>Next</button>
          </div>
        </div>
        <div id="table-scroll">
          <table className={pageRows.length < 4 ? "table--sparse" : undefined}>
            <thead>
              <tr>
                {visibleTableColumns.map((header) => {
                  const displayName = getColumnDisplayName(header, headerFriendlyNames);
                  const desc = getColumnDescription(header, displayName, descriptionsOfColumns);

                  const sortDir = sortConfig?.column === header ? sortConfig.direction : null;
                  const sortIndicator = sortDir ? (
                    <span className="sort-indicator" aria-hidden="true" style={{ marginLeft: 6 }}>
                      {sortDir === "asc" ? "▲" : "▼"}
                    </span>
                  ) : null;

                  return (
                    <th
                      key={header}
                      className={[
                        header === firstStickyColumn ? "col-sticky" : "",
                        dragColumn === header ? "th--dragging" : "",
                        dropColumn === header && dragColumn !== header
                          ? (visibleTableColumns.indexOf(dragColumn) > visibleTableColumns.indexOf(header) ? "th--drop-left" : "th--drop-right")
                          : "",
                      ].filter(Boolean).join(" ") || undefined}
                      draggable={!isSiteUrlColumn(header)}
                      onDragStart={(e) => {
                        setDragColumn(header);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", header);
                      }}
                      onDragOver={(e) => {
                        if (!dragColumn) return;
                        e.preventDefault();
                        if (dropColumn !== header) setDropColumn(header);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        moveColumn(dragColumn, header);
                        setDragColumn(null);
                        setDropColumn(null);
                      }}
                      onDragEnd={() => { setDragColumn(null); setDropColumn(null); }}
                      onClick={() => handleSortColumn(header)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSortColumn(header);
                        }
                      }}
                      tabIndex={0}
                      aria-sort={sortDir === "asc" ? "ascending" : sortDir === "desc" ? "descending" : "none"}
                      title={`Sort by ${displayName}${isSiteUrlColumn(header) ? "" : " (drag to reorder)"}`}
                      style={{ cursor: "pointer", userSelect: "none" }}
                    >
                      {desc ? (
                        <div className="header-wrapper">
                          <span className="header-content">{displayName}</span>
                          {sortIndicator}
                          <Tooltip content={desc} position="bottom">
                            <span className="tooltip-icon" onClick={(e) => e.stopPropagation()}>?</span>
                          </Tooltip>
                        </div>
                      ) : (
                        <span className="header-content">{displayName}{sortIndicator}</span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {visibleTableColumns.map((header) => {
                    const isSticky = header === firstStickyColumn;
                    const isNonCompliant = header === "Reasons_Non_Compliant";
                    const cellClasses = [
                      isNonCompliant ? "Reasons_Non_Compliant" : "",
                      isSticky ? "col-sticky" : "",
                    ].filter(Boolean).join(" ");

                    const isStructured = STRUCTURED_COLUMNS.has(String(header).toLowerCase());
                    let cellValue = "";
                    if (row) {
                      if (isResultColumn(header)) {
                        cellValue = resultForColumn(getSchemaClassificationForRow(row), header);
                      } else {
                        cellValue = row[header];
                        if (cellValue === undefined && isDeferredColumn(header)) cellValue = "Loading…";
                      }
                    }

                    return (
                      <td key={header} className={cellClasses || undefined}>
                        {isStructured ? (
                          <span className="cell-content">{renderJSONCell(cellValue)}</span>
                        ) : (
                          <span className="cell-content">{String(cellValue ?? "")}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div id="pager">
          <div>
            {totalItems > 0 && (
              <span>Showing {startIndex + 1}-{endIndex} of {totalItems}</span>
            )}
          </div>
          <div className="pager-actions">
            <button onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={safeCurrentPage <= 1}>Previous</button>
            <span>Page {safeCurrentPage} / {totalPages}</span>
            <button onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={safeCurrentPage >= totalPages}>Next</button>
          </div>
        </div>
      </div>
    );
  };

  const tableContent = (
    <div className="table-section-view">
      <h2 className="section-title" style={{ marginTop: 0 }}>Filter GPC Web Crawler Data</h2>

      <div className="table-controls">
        <div className="table-controls__field">
          <label htmlFor="state-select">State:</label>
          <div className="table-controls__select-wrap">
            {selectedState === "NJ_NY" && (
              <span
                title="There is a known issue with this state's data"
                style={{
                  position: "absolute",
                  top: "-6px",
                  right: "-6px",
                  zIndex: 1,
                  lineHeight: 0,
                  pointerEvents: "none",
                }}
              >
                <CautionIcon />
              </span>
            )}
            <select
              id="state-select"
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                setCurrentPage(1);
              }}
            >
              {AVAILABLE_STATES.map((stateCode) => (
                <option key={stateCode} value={stateCode}>
                  {formatStateLabel(stateCode)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-controls__field">
          <label htmlFor="time-period-select">Time Period:</label>
          <select
            id="time-period-select"
            value={selectedTimePeriod}
            onChange={(e) => {
              setSelectedTimePeriod(e.target.value);
              setCurrentPage(1);
            }}
          >
            {allowedTimePeriods.map((period) => (
              <option key={period.key} value={period.key}>
                {period.label}
              </option>
            ))}
          </select>
        </div>

        <div className="table-controls__actions">
          <Tooltip content="Choose which columns to show or hide in the dataset table" position="top">
            <button
              ref={pickerBtnRef}
              type="button"
              aria-expanded={showColumnPicker}
              aria-controls="column-picker"
              className={showColumnPicker ? "active edit-columns-btn" : "edit-columns-btn"}
              onClick={() => setShowColumnPicker((open) => !open)}
              disabled={schemaModeUnavailable || loading}
            >
              Edit Columns
            </button>
          </Tooltip>
          <button
            onClick={handleExportFiltered}
            disabled={totalItems === 0 || loading || schemaModeUnavailable}
          >
            Export filtered data ({totalItems})
          </button>
        </div>
      </div>

      <div className="table-search-row">
        <div className="table-count-badge">
          <strong>{totalItems.toLocaleString()}</strong>
          <span>Sites (after filters)</span>
        </div>

        <div className="table-search">
          <label htmlFor="url-search">Search URL:</label>
          <input
            id="url-search"
            type="text"
            placeholder="e.g., example.com"
            value={searchQuery}
            onChange={(e) => {
              setCurrentPage(1);
              setSearchQuery(e.target.value);
            }}
            className="input"
          />
        </div>
      </div>
      {schemaParseErrorCount > 0 && (
        <div className="notice-card notice-card--warning" role="status">
          Ignored invalid schema classifications in {schemaParseErrorCount} row
          {schemaParseErrorCount === 1 ? "" : "s"} for this dataset.
        </div>
      )}

      {showColumnPicker && (
        <div
          ref={pickerPanelRef}
          id="column-picker"
          className="card card--padded column-picker"
          role="group"
          aria-label="Toggle columns"
          style={{ position: "absolute", zIndex: 100, width: "100%", boxSizing: "border-box" }}
        >
          <div className="column-picker-header">
            <strong className="column-picker__title">Select columns to display</strong>
            <div className="column-picker-actions" style={{ display: "flex", gap: "8px" }}>
              <Tooltip content="Select and show all table columns" position="top">
                <button
                  type="button"
                  className="compact-btn"
                  onClick={() => setVisibleColumns(displayHeaders)}
                  disabled={displayHeaders.length === 0}
                  style={{ padding: "6px 14px", fontSize: "13px" }}
                >
                  Select all
                </button>
              </Tooltip>
              <Tooltip content="Hide all columns except the primary website URL" position="top">
                <button
                  type="button"
                  className="compact-btn"
                  onClick={() => {
                    const siteUrlCol = displayHeaders.find(isSiteUrlColumn);
                    if (siteUrlCol) {
                      setVisibleColumns([siteUrlCol]);
                    } else if (displayHeaders.length > 0) {
                      setVisibleColumns(displayHeaders.slice(0, 1));
                    }
                  }}
                  disabled={visibleColumns.length <= 1 && visibleColumns.some(isSiteUrlColumn)}
                  style={{ padding: "6px 14px", fontSize: "13px" }}
                >
                  Clear all
                </button>
              </Tooltip>
            </div>
          </div>
          
          <div className="column-categories" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {groupedColumns.map((cat) => (
              <div key={cat.id} className="column-category-section">
                <Tooltip content={CATEGORY_DESCRIPTIONS[cat.id] || `Columns grouped under ${cat.name}`} position="top">
                  <div style={{
                    fontWeight: "700",
                    fontSize: "15px",
                    color: "#0f172a",
                    borderBottom: "1px solid #cbd5e1",
                    paddingBottom: "6px",
                    marginBottom: "12px",
                    width: "100%",
                    cursor: "help"
                  }}>
                    {cat.name}
                  </div>
                </Tooltip>
                <div className="column-grid column-picker__grid">
                  {cat.columns.map((column) => {
                    const checked = visibleColumns.includes(column);
                    const id = `col-${column.replace(/\s+/g, "-")}`;
                    const displayName = getColumnDisplayName(column, headerFriendlyNames);
                    const desc =
                      getColumnDescription(column, displayName, descriptionsOfColumns) ||
                      `Toggle visibility for the ${displayName} column.`;

                    return (
                      <Tooltip key={column} content={desc} position="top">
                        <label
                          htmlFor={id}
                          className="column-item"
                        >
                          <input
                            id={id}
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setVisibleColumns((prev) => {
                                if (prev.includes(column)) {
                                  return prev.length === 1 ? prev : prev.filter((value) => value !== column);
                                }
                                return [...prev, column];
                              });
                              setCurrentPage(1);
                            }}
                            style={{ margin: 0, cursor: "pointer", width: "16px", height: "16px", flexShrink: 0 }}
                          />
                          <span className="column-picker__label">
                            {displayName}
                          </span>
                        </label>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {renderTableBody()}

      {selectedState === "NJ_NY" && <NJIPNotice onClick={goToNJIssuePage} />}
      {tableSelectedSeries.some((k) => k.startsWith("usps|")) && (
        <USPSNotice
          marginTop={selectedState === "NJ_NY" ? 8 : 16}
          onLearnMore={() => goToSection("learn-faq-usps")}
        />
      )}
    </div>
  );

  if (screen === "nj-issue") {
    return <NJIssuePage onBack={goBackFromNJIssue} />;
  }

  return (
    <div className="app-layout">
      <SideNav
        activeSectionId={activeSectionId}
        activeSubsectionId={activeLearnSection}
        onNavigate={goToSection}
      />
      <div className="app-container">
        <div className="hero-title-wrapper" id="page-top">
          <h1 className="page-title">GPC Compliance Data</h1>
        </div>

        {showOverview && (
          <div className="hero" id="section-overview">
            <p className="intro">
              The{" "}
              <a href="https://github.com/privacy-tech-lab/gpc-web-crawler" target="_blank" rel="noreferrer noopener" style={{ color: "#0369a1", fontWeight: "600" }}>GPC Web Crawler</a>{" "}
              analyzes websites&apos; compliance with{" "}
              <a href="https://globalprivacycontrol.org/" target="_blank" rel="noreferrer noopener" style={{ color: "#0369a1", fontWeight: "600" }}>Global Privacy Control (GPC)</a>{" "}
              at scale. GPC is a privacy preference signal that people can use to exercise their rights to opt out from web tracking.
              The GPC Web Crawler is based on <a href="https://www.selenium.dev/" target="_blank" rel="noreferrer noopener" style={{ color: "#0369a1", fontWeight: "600" }}>Selenium</a>{" "}
              and the <a href="https://github.com/privacy-tech-lab/gpc-web-crawler/tree/main/gpc-analysis-extension" target="_blank" rel="noreferrer noopener" style={{ color: "#0369a1", fontWeight: "600" }}>OptMeowt Analysis extension</a>.
              To track the evolution of GPC compliance on the web over time we are performing regular crawls of a set of 11,708 websites.
            </p>

            <div className="overview-grid">
              {OVERVIEW_CARDS.map(({ id, Icon, title, bullets }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => goToSection(id)}
                  className="card overview-card"
                >
                  <div className="overview-card__icon">
                    <Icon />
                  </div>
                  <div>
                    <h3 className="overview-card__title">{title}</h3>
                    <ul className="overview-card__list">
                      {bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  </div>
                </button>
              ))}
            </div>

            <footer style={{ marginTop: "60px", paddingTop: "16px", borderTop: "1px solid #e2e8f0", textAlign: "center", fontSize: "12px", color: "#64748b" }}>
              <a
                href="/privacy-policy.html"
                target="_blank"
                rel="noreferrer noopener"
                style={{ color: "#64748b", textDecoration: "underline" }}
              >
                Privacy Policy
              </a>
            </footer>
          </div>
        )}

      {!showOverview && showLearn && (
        <LearnMore
          activeSection={activeLearnSection}
          onActiveSectionChange={setActiveLearnSection}
          onNavigate={goToSection}
          onNavigateToNJIssue={goToNJIssuePage}
        />
      )}

      {!showOverview && !showLearn && (
      <ReasonTrendsChart
        viewMode={viewMode}
        resultMode={resultMode}
        setResultMode={setResultMode}
        tableContent={tableContent}
        timePeriods={TIME_PERIODS}
        stateMonths={STATE_MONTHS}
        graphSelectedSeries={graphSelectedSeries}
        setGraphSelectedSeries={setGraphSelectedSeries}
        tableSelectedSeries={tableSelectedSeries}
        setTableSelectedSeries={setTableSelectedSeries}
        selectedStates={selectedStates}
        setSelectedStates={setSelectedStates}
        onNavigateToNJIssue={goToNJIssuePage}
        onNavigateToUSPSFaq={() => goToSection("learn-faq-usps")}
        tableSelectedState={selectedState}
        chartType={chartType}
        setChartType={setChartType}
        activeChart={activeChart}
        setActiveChart={setActiveChart}
        setCurrentPage={setCurrentPage}
        expandedCategories={expandedFilterCategories}
        setExpandedCategories={setExpandedFilterCategories}
        gppSection={
          <LazyOnView
            fallback={
              <div
                className="card card--padded section"
                style={{ minHeight: 360 }}
                aria-hidden="true"
              />
            }
          >
            <Suspense
              fallback={
                <div
                  className="card card--padded section"
                  style={{ minHeight: 360 }}
                >
                  <p className="muted-text">Loading GPC breakdown…</p>
                </div>
              }
            >
              <BeforeAfterBreakdown
                timePeriods={TIME_PERIODS}
                stateMonths={STATE_MONTHS}
                onNavigateToNJIssue={goToNJIssuePage}
              />
            </Suspense>
          </LazyOnView>
        }
      />
      )}
      </div>
    </div>
  );
}

export default App;