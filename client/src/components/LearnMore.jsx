import { useEffect, useRef, useState } from "react";
import "./LearnMore.css";
import { LEARN_SECTIONS, LEARN_LAST_UPDATED } from "./learnMoreSections.js";
import datasetsManifest from "../generated/datasets.json";
import { formatStateLabel } from "../utils/stateLabels.js";

const URLS = {
  crawler: "https://github.com/privacy-tech-lab/gpc-web-crawler",
  webUi: "https://github.com/privacy-tech-lab/gpc-web-ui",
  webUiIssues: "https://github.com/privacy-tech-lab/gpc-web-ui/issues",
  iabTechLab: "https://iabtechlab.com/",
  lab: "https://github.com/privacy-tech-lab",
  gpc: "https://globalprivacycontrol.org/",
  optmeowt: "https://github.com/privacy-tech-lab/gpc-optmeowt",
  labSite: "https://privacytechlab.org/",
  ca: "https://oag.ca.gov/privacy/ccpa",
  caAgency: "https://cppa.ca.gov/",
  co: "https://coag.gov/cpa",
  ct: "https://portal.ct.gov/ag/sections/privacy/the-connecticut-data-privacy-act",
  nj: "https://www.njconsumeraffairs.gov/ocp/Pages/NJ-Data-Privacy-Law-FAQ.aspx",
  w3cPrivacyWg: "https://www.w3.org/groups/wg/privacy/",
  gamUsps: "https://support.google.com/admanager/answer/9561023",
};

/* ---------- Compliance Result truth tables (from the Compliance Classifications sheet) ---------- */

const OO = "Opted Out";
const DNOO = "Did Not Opt Out";
const INC = "Inconclusive";
const OTHER = "Other"; // evidence value: invalid, missing or not applicable
const NONE = "None"; // result value: no usable evidence at all

// GPP, OptanonConsent -> Technical Compliance Result
const TECHNICAL_ROWS = [
  [OO, OO, OO],
  [OO, OTHER, OO],
  [OTHER, OO, OO],
  [DNOO, DNOO, DNOO],
  [DNOO, OTHER, DNOO],
  [OTHER, DNOO, DNOO],
  [OO, DNOO, INC],
  [DNOO, OO, INC],
  [INC, OO, INC],
  [INC, DNOO, INC],
  [INC, OTHER, INC],
  [OTHER, OTHER, NONE],
];

// Well-known, Technical Compliance Result -> Overall Compliance Result
const FINAL_ROWS = [
  [OO, OO, OO],
  [OTHER, OO, OO],
  [DNOO, DNOO, DNOO],
  [OTHER, DNOO, DNOO],
  [OO, DNOO, INC],
  [DNOO, OO, INC],
  [OO, INC, INC],
  [DNOO, INC, INC],
  [OTHER, INC, INC],
  [OO, NONE, INC],
  [DNOO, NONE, INC],
  [OTHER, NONE, NONE],
];

const PILL_CLASS = {
  [OO]: "lm-pill--opted",
  [DNOO]: "lm-pill--did-not",
  [INC]: "lm-pill--inconsistent",
  [OTHER]: "lm-pill--na",
  [NONE]: "lm-pill--none",
};

function Pill({ value }) {
  return <span className={`lm-pill ${PILL_CLASS[value]}`}>{value}</span>;
}

function TruthTable({ label, columns, rows }) {
  return (
    <div className="lm-table-wrap">
      <table className="lm-table lm-table--truth" aria-label={label}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((value, j) => (
                <td key={j}>
                  <Pill value={value} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Per-signal classification sheets (from the project's classification sheet) ---------- */

const USPS_ROWS = [
  ['1*Y*, 1*N*, 1*-*, Invalid, "null"', "1*Y*", "USPS: Opted Out"],
  ['1*Y*, 1*N*, 1*-*, Invalid, "null"', "1*N*", "USPS: Did Not Opt Out"],
  ['1*-*, Invalid, "null"', "1*-*", "USPS: Not Applicable"],
  ['1*Y*, 1*N*, 1*-*, Invalid, "null"', "Invalid", "USPS: Invalid USPS after Opt-out"],
  ["1*Y*, 1*N*", "1*-*", "USPS: Missing USPS after Opt-out"],
  ['1*Y*, 1*N*, 1*-*, Invalid', '"null"', "USPS: Missing USPS after Opt-out"],
  ['"null"', '"null"', "USPS: None"],
];

const GPP_ROWS = [
  ["0, 1, 2, invalid, None, {}", "1", "Opted Out", "Opted Out"],
  ["0, 1, 2, invalid, None, {}", "2", "Did Not Opt Out", "Did Not Opt Out"],
  ["0, invalid, None, {}", "0", "Not Applicable", "Other"],
  ["0, 1, 2, invalid, None, {}", "invalid", "Invalid GPP String after Opt-out", "Other"],
  ["1, 2", "0", "Missing GPP String after Opt-out", "Other"],
  ["0, 1, 2, invalid", "{}", "Missing GPP String after Opt-out", "Other"],
  ["0, 1, 2, invalid, {}", "None", "Missing GPP String after Opt-out", "Other"],
  ["None, {}", "{}", "None", "Other"],
  ["None", "None", "None", "Other"],
];

const OPTANON_ROWS = [
  ['isGpcEnabled=1, isGpcEnabled=0, Invalid, "null"', "isGpcEnabled=1", "OptanonConsent: Opted Out", "Opted Out"],
  ['isGpcEnabled=1, isGpcEnabled=0, Invalid, "null"', "isGpcEnabled=0", "OptanonConsent: Did Not Opt Out", "Did Not Opt Out"],
  ['isGpcEnabled=1, isGpcEnabled=0, Invalid, "null"', "Invalid", "OptanonConsent: Invalid OptanonConsent String after Opt-out", "Other"],
  ["isGpcEnabled=1, isGpcEnabled=0, Invalid", '"null"', "OptanonConsent: Missing OptanonConsent String after Opt-out", "Other"],
  ['"null"', '"null"', "OptanonConsent: None", "Other"],
];

const WELLKNOWN_ROWS = [
  ["\"gpc\": true and a lastUpdate", "Well-known: Opted Out", "Opted Out"],
  ["\"gpc\": true and no lastUpdate", "Well-known: Opted Out", "Opted Out"],
  ["\"gpc\": false and a lastUpdate", "Well-known: Did Not Opt Out", "Did Not Opt Out"],
  ["\"gpc\": false and no lastUpdate", "Well-known: Did Not Opt Out", "Did Not Opt Out"],
  ["Invalid", "Well-known: Invalid Well-known", "Other"],
  ["None", "Well-known: None", "Other"],
];

// Pick a pill color from a classification label such as "USPS: Missing USPS after Opt-out".
function pillKind(label) {
  if (/^Other$/.test(label)) return "na";
  if (/^Inconclusive$/.test(label)) return "inconsistent";
  if (/: None$|^None$/.test(label)) return "none";
  if (/Invalid/.test(label)) return "invalid";
  if (/Missing/.test(label)) return "missing";
  if (/Not Applicable/.test(label)) return "na";
  if (/Did Not Opt Out/.test(label)) return "did-not";
  if (/Opted Out/.test(label)) return "opted";
  return "none";
}

function ClassTable({ label, columns, rows, pillColumns }) {
  return (
    <div className="lm-table-wrap">
      <table className="lm-table lm-table--class" aria-label={label}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((value, j) => (
                <td key={j}>
                  {pillColumns.includes(j) ? (
                    <span
                      className={`lm-pill lm-pill--${pillKind(value)}${value.length <= 18 ? " lm-pill--short" : ""}`}
                    >
                      {value}
                    </span>
                  ) : (
                    value
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Expandable({ id, summary, children }) {
  return (
    <details className="lm-details" id={id}>
      <summary>{summary}</summary>
      <div className="lm-details__body">{children}</div>
    </details>
  );
}

/* ---------- Small helpers ---------- */

function ExtLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  );
}

function LinkButton({ onClick, children }) {
  return (
    <button type="button" className="lm-linkbtn" onClick={onClick}>
      {children}
    </button>
  );
}

function jumpTo(id) {
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "start",
  });
}

/* ---------- FAQ references ---------- */

// One place for the questions, so each link reads exactly like its FAQ entry.
const FAQ = {
  technical: { id: "learn-faq-technical", question: "How does GPC work technically?" },
  cookies: { id: "learn-faq-cookies", question: "What are cookies, and how are they related to GPC?" },
  cookieOptOut: {
    id: "learn-faq-cookie-opt-out",
    question: "How is opting out of cookies different from using GPC?",
  },
  noSignal: {
    id: "learn-faq-no-signal",
    question: "Why isn’t a site with no sign of GPC support marked as Did Not Opt Out?",
  },
  gpp: { id: "learn-faq-gpp", question: "How are multiple GPP sections treated?" },
  usps: { id: "learn-faq-usps", question: "Why is USPS collected and not used?" },
  differ: {
    id: "learn-faq-differ",
    question: "Why can a site’s result differ between states or crawls?",
  },
  njny: { id: "learn-faq-njny", question: "Why is the New Jersey data labeled NJ/NY?" },
};

// Opens the FAQ entry first, then scrolls to it.
function openFaq(id) {
  const entry = document.getElementById(id);
  if (!entry) return;
  entry.open = true;
  entry.querySelector("summary")?.focus({ preventScroll: true });
  jumpTo(id);
}

function FaqRef({ faq }) {
  return (
    <p className="lm-faqref">
      FAQ: <LinkButton onClick={() => openFaq(faq.id)}>{faq.question}</LinkButton>
    </p>
  );
}

/* ---------- Page ---------- */

export default function LearnMore({
  activeSection,
  onActiveSectionChange,
  onNavigate,
  onNavigateToNJIssue,
}) {
  const slotRef = useRef(null);
  const [stuck, setStuck] = useState(false);

  // Scroll-spy: tells the side nav which subsection is in view, and pins the
  // phone-only "jump to" strip once its slot scrolls off the top. (position:
  // sticky doesn't work here because .app-layout sets overflow-x: hidden.)
  useEffect(() => {
    let frame = 0;
    let lastActive = null;
    let lastStuck = false;

    function update() {
      frame = 0;
      let current = LEARN_SECTIONS[0].id;
      for (const { id } of LEARN_SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) current = id;
      }
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) current = LEARN_SECTIONS[LEARN_SECTIONS.length - 1].id;
      if (current !== lastActive) {
        lastActive = current;
        onActiveSectionChange?.(current);
      }

      const slot = slotRef.current;
      const nextStuck = Boolean(
        slot && slot.offsetParent !== null && slot.getBoundingClientRect().top < 0,
      );
      if (nextStuck !== lastStuck) {
        lastStuck = nextStuck;
        setStuck(nextStuck);
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [onActiveSectionChange]);

  // Keep the active chip visible in the phone strip.
  useEffect(() => {
    const slot = slotRef.current;
    if (!slot || slot.offsetParent === null) return;
    slot
      .querySelector(".lm-chip--active")
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [activeSection]);

  return (
    <div className="lm" id="section-learn">
      <div className="lm-jump-slot" ref={slotRef}>
        <nav className={`lm-jump${stuck ? " lm-jump--stuck" : ""}`} aria-label="Learn More sections">
          {LEARN_SECTIONS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={`lm-chip${activeSection === id ? " lm-chip--active" : ""}`}
              aria-current={activeSection === id ? "true" : undefined}
              onClick={() => jumpTo(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      <h2 className="lm-title">Learn More</h2>
      <p className="lm-lede">
        How Global Privacy Control works, how we collect and classify the data on this site, and
        the state laws behind it.
      </p>

      {/* ───────────── What is GPC ───────────── */}
      <section className="lm-section" id="learn-gpc" aria-labelledby="learn-gpc-h">
        <h3 id="learn-gpc-h">What is GPC?</h3>
        <figure className="lm-flow">
          <div className="lm-flow__row">
            <div className="lm-flow__node lm-flow__node--you">
              <strong>Browser</strong>
              <span>GPC setting turned on</span>
            </div>
            <div className="lm-flow__link">
              <span>GPC signal</span>
            </div>
            <div className="lm-flow__node">
              <strong>Website</strong>
              <span>Honors the signal</span>
            </div>
            <div className="lm-flow__link lm-flow__link--blocked">
              <span>No sale or sharing of data</span>
            </div>
            <div className="lm-flow__node lm-flow__node--third">
              <strong>Third parties</strong>
              <span>Ads, data brokers</span>
            </div>
          </div>
        </figure>
        <p>
          <ExtLink href={URLS.gpc}>Global Privacy Control (GPC)</ExtLink> is a signal sent from 
          your browser to every website you visit. It tells each site that you want to opt out of the 
          sale and sharing of your personal data. You only need to turn it on
          once in your browser. Where state law requires it, covered businesses must then stop
          selling or sharing your personal information.
        </p>
        <FaqRef faq={FAQ.cookieOptOut} />
        <FaqRef faq={FAQ.technical} />
        <p>
          In a growing number of states, honoring GPC is the law. California, Colorado, Connecticut and New
          Jersey, among others, require covered businesses to treat it as a valid opt-out request.
          See <LinkButton onClick={() => jumpTo("learn-laws")}>State laws</LinkButton> for the
          details.
        </p>
        <h4>Sending the signal</h4>
        <p>
          Starting in 2027, California law requires browsers to have a built-in setting for sending
          an opt-out signal such as GPC.
          Additionally, our own browser extension,{" "}
          <ExtLink href={URLS.optmeowt}>OptMeowt</ExtLink>, sends GPC signals for you with Firefox or Chrome. The{" "}
          <ExtLink href={URLS.gpc}>GPC website</ExtLink> keeps the current list of supported
          browsers and extensions.
        </p>
      </section>

      {/* ───────────── How do sites honor GPC (and how we measure it) ───────────── */}
      <section className="lm-section" id="learn-how" aria-labelledby="learn-how-h">
        <h3 id="learn-how-h">How do sites honor GPC, and how do we measure it?</h3>
        <p>
          Sending the signal is only half of it: a site has to act on it. Sites can do this in
          several ways. We measure one widely used way, privacy strings.
        </p>

        <h4>Privacy strings</h4>
        <p>
          A privacy string is a short piece of encoded text
          that records a visitor’s privacy choices, usually stored in a cookie or exposed to the
          page’s code. When a site receives GPC, it updates the string to show that the visitor
          opted out of the sale and sharing of their data. Advertisers and other third parties on
          the page read the string before they use the visitor’s data, so the opt-out reaches them
          without the visitor doing anything else.
        </p>
        <FaqRef faq={FAQ.cookies} />
        <p>
          Privacy strings are <em>technical evidence</em>; they show what a site’s code did after
          it received GPC. We measure each one by comparing it before and after GPC is sent and
          giving it a classification. The tables below show how we classify each one. The{" "}
          <LinkButton onClick={() => jumpTo("learn-compliance")}>How we decide a site’s result</LinkButton>{" "}
          section explains how these classifications are combined into one result.
        </p>
        <h5 className="lm-subhead">GPP</h5>
        <p>
          The Global Privacy Protocol is an industry standard from <ExtLink href={URLS.iabTechLab}>IAB Tech Lab</ExtLink> that websites and
          advertisers use to record a visitor’s privacy choices. It is one encoded string with a
          section for the US nationally and for individual states, and each section records
          opt-outs such as SaleOptOut, SharingOptOut and TargetedAdvertisingOptOut.
        </p>
        <FaqRef faq={FAQ.gpp} />
        <Expandable summary="GPP classification sheet">
          <p className="lm-fine">
            In the before and after columns, 1 means opted out, 2 means did not opt out and 0 means
            not applicable. Each classification is labeled by section and field, for example “GPP
            CA: SharingOptOut Opted Out”. A site can have several GPP classifications at once.
            “Invalid” means a GPP string that cannot be decoded.
          </p>
          <ClassTable
            label="GPP classification sheet"
            columns={[
              "Before GPC (SaleOptOut, SharingOptOut or TargetedAdvertisingOptOut)",
              "After GPC",
              "Classification",
              "Technical evidence",
            ]}
            rows={GPP_ROWS}
            pillColumns={[2, 3]}
          />
        </Expandable>

        <h5 className="lm-subhead">OptanonConsent</h5>
        <p>
          OptanonConsent is stored in a cookie set by OneTrust, a widely used consent management
          platform that many sites rely on for their cookie banners. Its <code>isGpcEnabled</code>{" "}
          value records whether the banner registered GPC: 1 means it did and 0 means it did not.
        </p>
        <Expandable summary="OptanonConsent classification sheet">
          <p className="lm-fine">
            “Invalid” means an OptanonConsent string with characters other than 0 or 1, or a longer
            string.
          </p>
          <ClassTable
            label="OptanonConsent classification sheet"
            columns={["Before GPC", "After GPC", "Classification", "Technical evidence"]}
            rows={OPTANON_ROWS}
            pillColumns={[2, 3]}
          />
        </Expandable>

        <h5 className="lm-subhead">USPS</h5>
        <p>
          The US Privacy String is a four-character code from IAB Tech Lab whose third character
          records whether the visitor opted out of the sale of their data (Y for yes, N for no).
          While widely used, it is considered deprecated and has been replaced by GPP,
          so we don’t use it to calculate compliance results.
        </p>
        <FaqRef faq={FAQ.usps} />
        <Expandable summary="USPS classification sheet">
          <p className="lm-fine">
            The * stands for a character in that position that can be Y, N or -. “Invalid” means a
            USPS that is not four characters long or has invalid values (characters other than 1,
            Y, N or -).
          </p>
          <ClassTable
            label="USPS classification sheet"
            columns={["Before GPC", "After GPC", "Classification"]}
            rows={USPS_ROWS}
            pillColumns={[2]}
          />
        </Expandable>

        <h4>Other ways</h4>
        <p>
          Privacy strings aren’t the only way a site can honor GPC. A site can also act on the
          signal behind the scenes, in ways that leave no standard record and can’t be observed
          from the outside. We don’t measure those, so a site that honors GPC only that way looks
          the same to us as one that ignores it.
        </p>
        <p>
          There is one way a site can tell us directly that it supports GPC: the
          Well-known file.
        </p>

        <h5 className="lm-subhead">Well-known</h5>
        <p>
          The Well-known file is a small file at <code>/.well-known/gpc.json</code> that a site
          publishes itself to say whether it supports GPC. It lets a site speak for itself even
          when we can’t see how it responds.
        </p>
        <p>
          But it is <em>declarative evidence</em>, not technical evidence. It is self-reported: it
          shows what a site says rather than what its code did, and nothing ties the file to the
          site’s actual behavior. A site could publish it without ever acting on GPC, or change its
          code without updating the file. For that reason, a Well-known file can never decide a site’s result by itself. It can back up
          the technical evidence or contradict it, and with no technical evidence behind it, the
          result is Inconclusive.
        </p>
        <Expandable summary="Well-known classification sheet">
          <p className="lm-fine">
            “Invalid” means a Well-known file that includes neither “gpc”: true nor “gpc”: false.
          </p>
          <ClassTable
            label="Well-known classification sheet"
            columns={["Well-known", "Classification", "Declarative evidence"]}
            rows={WELLKNOWN_ROWS}
            pillColumns={[1, 2]}
          />
        </Expandable>
      </section>

      {/* ───────────── Compliance result breakdown ───────────── */}
      <section className="lm-section" id="learn-compliance" aria-labelledby="learn-compliance-h">
        <h3 id="learn-compliance-h">How we decide a site’s result</h3>
        <p>
          For each site we compare what its privacy signals looked like before and after GPC was
          sent. Each signal is classified on its own (see{" "}
          <LinkButton onClick={() => jumpTo("learn-how")}>How do sites honor GPC</LinkButton>
          ), and those classifications are then combined into one result in two steps.
        </p>

        <h4>Technical vs. overall result</h4>
        <p>
          The <strong>Technical Compliance Result</strong> compares GPP and OptanonConsent, the two
          signals that show what a site’s code actually did after receiving GPC. The{" "}
          <strong>Overall Compliance Result</strong> then compares that technical result with the
          site’s Well-known file.
        </p>
        <p>
          We use two steps because the Well-known file is self-reported: it shows what a
          site says, not what its code did. That is why it can confirm or contradict the technical result, but never stand in for it.
        </p>

        <figure className="lm-merge">
          <svg viewBox="0 0 360 200" role="img" aria-label="GPP and OptanonConsent combine into the technical result, which is then compared with the Well-known file to give the overall compliance result.">
            <defs>
              <marker id="lm-merge-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0 0L10 5L0 10z" />
              </marker>
            </defs>
            <g className="lm-merge__evidence">
              <rect x="4" y="4" width="112" height="44" rx="7" />
              <text className="lm-merge__title" x="60" y="23">GPP</text>
              <text x="60" y="38">Technical evidence</text>
            </g>
            <g className="lm-merge__evidence">
              <rect x="126" y="4" width="112" height="44" rx="7" />
              <text className="lm-merge__title" x="182" y="23">OptanonConsent</text>
              <text x="182" y="38">Technical evidence</text>
            </g>
            <path className="lm-merge__line" d="M60 48V61H121V75" markerEnd="url(#lm-merge-arrow)" />
            <path className="lm-merge__line" d="M182 48V61H121" />
            <g className="lm-merge__result">
              <rect x="46" y="76" width="150" height="44" rx="7" />
              <text className="lm-merge__title" x="121" y="102">Technical result</text>
            </g>
            <g className="lm-merge__declared">
              <rect x="246" y="76" width="110" height="44" rx="7" />
              <text className="lm-merge__title" x="301" y="95">Well-known file</text>
              <text x="301" y="110">Declarative evidence</text>
            </g>
            <path className="lm-merge__line" d="M121 120V133H211V147" markerEnd="url(#lm-merge-arrow)" />
            <path className="lm-merge__line" d="M301 120V133H211" />
            <g className="lm-merge__result">
              <rect x="81" y="148" width="260" height="44" rx="7" />
              <text className="lm-merge__title" x="211" y="174">Overall compliance result</text>
            </g>
          </svg>
        </figure>

        <h4>The four possible results</h4>
        <dl className="lm-defs">
          <dt>
            <Pill value={OO} />
          </dt>
          <dd>The evidence shows the site honored the GPC opt-out request.</dd>
          <dt>
            <Pill value={DNOO} />
          </dt>
          <dd>The evidence shows the site did not honor the request.</dd>
          <dt>
            <Pill value={INC} />
          </dt>
          <dd>Disagreeing or insufficient signals mean the evidence doesn’t settle whether the site honored GPC.</dd>
          <dt>
            <Pill value={NONE} />
          </dt>
          <dd>There is no usable evidence: every signal is Other.</dd>
        </dl>
        <FaqRef faq={FAQ.noSignal} />

        <h4>The rules</h4>
        <Expandable summary="Technical Compliance Result rules">
          <p>
            Each signal’s evidence is Opted Out, Did Not Opt Out or Other. Other covers anything
            that is neither: invalid, missing or not applicable. If GPP and OptanonConsent agree,
            that is the result. If one of them is Other, the other decides. If they conflict, or if
            the GPP fields conflict with each other, the result is Inconclusive. If both are Other, the result is None.
          </p>
          <TruthTable
            label="Technical Compliance Result rules"
            columns={["GPP", "OptanonConsent", "Technical Compliance Result"]}
            rows={TECHNICAL_ROWS}
          />
        </Expandable>
        <Expandable summary="Overall Compliance Result rules">
          <p>
            A Well-known declaration that matches the Technical Compliance Result confirms it, and
            one that conflicts makes the result Inconclusive. If the Well-known file is Other, the
            Technical Compliance Result stands. A Well-known declaration with no technical evidence
            behind it (a Technical Compliance Result of None) is Inconclusive.
          </p>
          <TruthTable
            label="Overall Compliance Result rules"
            columns={["Well-known", "Technical Compliance Result", "Overall Compliance Result"]}
            rows={FINAL_ROWS}
          />
        </Expandable>

        <p className="lm-fine">
          These are automated technical findings about what a site’s code did, not legal
          conclusions. Each site’s results are in the{" "}
          <LinkButton onClick={() => onNavigate?.("table")}>Data Table</LinkButton>.
        </p>
      </section>

      {/* ───────────── How we get our data ───────────── */}
      <section className="lm-section" id="learn-data" aria-labelledby="learn-data-h">
        <h3 id="learn-data-h">How we get our data</h3>
        <p>
          Our data comes from the <ExtLink href={URLS.crawler}>GPC Web Crawler</ExtLink>, an open-source tool built
          by the Privacy Tech Lab that checks, at scale, whether websites honor GPC. It is built on
          Selenium, which automates a browser, and on the OptMeowt Analysis extension, which
          records what a site does with privacy signals.
        </p>
        <p>For each website, the crawler:</p>
        <ol className="lm-steps">
          <li>Loads the site and records its privacy strings and cookies before GPC is sent.</li>
          <li>Turns on GPC and records the same values again.</li>
          <li>
            Compares the two. How a value changes tells us whether the site opted the visitor out
            (see{" "}
            <LinkButton onClick={() => jumpTo("learn-compliance")}>
              How we decide a site’s result
            </LinkButton>
            ).
          </li>
        </ol>
        <p>
          Our crawl set has 11,708 popular US websites that already had code for handling privacy choices or used major ad
          networks. We chose them in late 2023, favoring sites likely to have enough California
          visitors to fall under the California Consumer Privacy Act (CCPA). We crawl the same set
          regularly, so the{" "}
          <LinkButton onClick={() => onNavigate?.("trends")}>Trends Chart</LinkButton> can show
          change over time, and you can browse the sites in the{" "}
          <LinkButton onClick={() => onNavigate?.("table")}>Data Table</LinkButton>.
        </p>
        <p>
          Many sites decide which privacy rules to apply based on where a visitor is, so we run a
          separate crawl for each state. Connecticut crawls are run from Wesleyan University, in Connecticut.
          For crawls in other states, we use a VPN server in that state.
        </p>
        <FaqRef faq={FAQ.njny} />
        <FaqRef faq={FAQ.differ} />
        <p>
          The crawler’s code is on <ExtLink href={URLS.crawler}>GitHub</ExtLink>, and you can use it to
          run your own custom crawls.
        </p>
      </section>

      {/* ───────────── State laws ───────────── */}
      <section className="lm-section" id="learn-laws" aria-labelledby="learn-laws-h">
        <h3 id="learn-laws-h">State laws</h3>
        <div className="lm-note" role="note">
          State laws covering GPC are evolving. This page was last updated {LEARN_LAST_UPDATED}.
        </div>

        <h4>What the laws cover</h4>
        <p>
          The four states we crawl have broadly similar laws. They apply to businesses above certain
          size or data-volume thresholds, so not every website is covered. In general they give
          residents the right to:
        </p>
        <ul className="lm-list">
          <li>Find out what personal data a business holds about them, and correct or delete it.</li>
          <li>Limit how their sensitive data is used, or require consent before it is used.</li>
          <li>Opt out of the sale of their personal data and of its use for targeted advertising. This opt-out is what GPC handles.</li>
        </ul>

        <h4>Breakdown by state</h4>

        <article className="lm-state" id="learn-laws-ca">
          <h5>California</h5>
          <p>
            The California Consumer Privacy Act, as amended by the California Privacy Rights Act,
            requires businesses to treat GPC as a valid request to
            opt out of the sale and sharing of personal information. Official documentation:{" "}
            <ExtLink href={URLS.ca}>Attorney General CCPA page</ExtLink> and{" "}
            <ExtLink href={URLS.caAgency}>California Privacy Protection Agency</ExtLink>.
          </p>
        </article>

        <article className="lm-state" id="learn-laws-co">
          <h5>Colorado</h5>
          <p>
            Since July 1, 2024, the Colorado Privacy Act has required businesses to honor universal
            opt-out mechanisms, and the state recognizes GPC. Official documentation:{" "}
            <ExtLink href={URLS.co}>Colorado Privacy Act page</ExtLink>.
          </p>
        </article>

        <article className="lm-state" id="learn-laws-ct">
          <h5>Connecticut</h5>
          <p>
            Since January 1, 2025, the Connecticut Data Privacy Act has required businesses to treat
            browser signals such as GPC as opt-out requests. Official documentation:{" "}
            <ExtLink href={URLS.ct}>Connecticut Data Privacy Act page</ExtLink>.
          </p>
        </article>

        <article className="lm-state" id="learn-laws-nj">
          <h5>New Jersey</h5>
          <p>
            Since July 15, 2025, the New Jersey Data Privacy Act has required businesses to honor
            universal opt-out mechanisms such as GPC. Official documentation:{" "}
            <ExtLink href={URLS.nj}>NJ Data Privacy Law FAQ</ExtLink>.
          </p>
        </article>

        <h4>If your state has no state-specific law</h4>
        <p>
          A growing number of states have passed comprehensive privacy laws. Counts vary by source
          and change often, but by mid-2026 it was roughly two dozen, and about a dozen of those
          require businesses to honor GPC. Not every state law does: Virginia and Utah, for
          example, give residents an opt-out right but don’t require sites to detect the signal. If
          you live in a state with no comprehensive law:
        </p>
        <ul className="lm-list">
          <li>
            You can still turn on GPC. Websites generally aren’t legally required to respond to it
            where no law says so, though some choose to honor it for all visitors.
          </li>
          <li>
            There is no comprehensive federal privacy law. Narrower laws protect specific kinds of
            data, such as health information and children’s data, and some states cover things like
            biometric data.
          </li>
          <li>
            Consumer protection law still applies. The Federal Trade Commission and state attorneys
            general can act against companies that deceive consumers, for example by promising in a
            privacy policy to honor opt-outs and then not doing so.
          </li>
          <li>
            Your rights follow where you live, not where the company is based. Your state attorney
            general’s website is the best place to check what applies to you.
          </li>
        </ul>
        <p className="lm-fine">
          This page gives general information about these laws, not legal advice.
        </p>
      </section>

      {/* ───────────── Who we are ───────────── */}
      <section className="lm-section" id="learn-about" aria-labelledby="learn-about-h">
        <h3 id="learn-about-h">Who we are</h3>
        <p>
          This site is made by the <ExtLink href={URLS.labSite}>Privacy Tech Lab</ExtLink>, a research
          group affiliated with Wesleyan University.
        </p>
        <p>
          We also build <ExtLink href={URLS.optmeowt}>OptMeowt</ExtLink>, a free, open-source browser
          extension that sends GPC with every request so you can opt out of the sale and sharing of
          your data on every site you visit.
        </p>
        <p>
          Our work is open source on <ExtLink href={URLS.lab}>GitHub</ExtLink>, including the{" "}
          <ExtLink href={URLS.crawler}>GPC Web Crawler</ExtLink> and the{" "}
          <ExtLink href={URLS.webUi}>GPC Web UI</ExtLink>. To report an error or ask a question,{" "}
          <ExtLink href={URLS.webUiIssues}>open an issue</ExtLink> on this site’s repository.
        </p>
      </section>

      {/* ───────────── FAQ ───────────── */}
      <section className="lm-section" id="learn-faq" aria-labelledby="learn-faq-h">
        <h3 id="learn-faq-h">Frequently asked questions</h3>

        <Expandable id={FAQ.technical.id} summary={FAQ.technical.question}>
          <p>
            When GPC is on, your browser adds an HTTP header, <code>Sec-GPC: 1</code>, to the
            requests it sends, both to the site you’re visiting and to third parties that the page
            loads. A server can read the header as soon as a request arrives. When GPC is off, the
            header isn’t sent.
          </p>
          <p>
            Code running on the page can read the same choice through a JavaScript property,{" "}
            <code>navigator.globalPrivacyControl</code>, which is <code>true</code> when GPC is on.
            A consent banner, for example, can check it and record an opt-out.
          </p>
          <p>
            The signal doesn’t block anything by itself. It states your choice, and the site has to
            act on it. The specification is maintained through the{" "}
            <ExtLink href={URLS.w3cPrivacyWg}>W3C Privacy Working Group</ExtLink>.
          </p>
        </Expandable>

        <Expandable id={FAQ.cookies.id} summary={FAQ.cookies.question}>
          <p>
            Cookies are small pieces of data that websites store in your browser. They can keep you
            logged in, remember your preferences or, especially when set by third parties, help
            track what you do across sites.
          </p>
          <p>
            GPC is not a cookie. It is a signal your browser sends along with its requests, so
            clearing your cookies doesn’t turn it off, and turning it on doesn’t block or delete
            cookies. The two meet when a site receives GPC: it may record your opt-out in a cookie,
            such as OptanonConsent or one holding a privacy string. We read those cookies to see how
            a site responded.
          </p>
        </Expandable>

        <Expandable id={FAQ.cookieOptOut.id} summary={FAQ.cookieOptOut.question}>
          <p>
            Opting out through a cookie banner usually applies only to that website, in that
            browser. What it covers depends on the choices the banner offers. The site often saves
            your answer in a cookie, so if you clear your cookies, you may have to choose again.
          </p>
          <p>
            GPC is a setting you turn on once, and your browser then sends it to every site you
            visit. It asks sites to opt you out of the sale and sharing of your personal data. It
            doesn’t reject all cookies, so sites can still use cookies for things like keeping you
            logged in. Whether a site has to honor it depends on the laws that apply.
          </p>
        </Expandable>

        <Expandable id={FAQ.noSignal.id} summary={FAQ.noSignal.question}>
          <p>
            Because finding nothing doesn’t show that a site ignored the request. It may act on GPC
            behind the scenes, where we can’t see it. It also may not sell or share personal data,
            or may not be covered by a law that requires it to respond. When there is no usable
            evidence either way, the result is None.
          </p>
        </Expandable>

        <Expandable id={FAQ.gpp.id} summary={FAQ.gpp.question}>
          <p>
            We only analyze sections for the jurisdiction of the crawl, so a California crawl
            ignores a Colorado section. Where sections overlap, such as US National and California,
            each applicable section and opt-out field is classified on its own. A section must be
            present both before and after GPC is sent. If a site switches from one section to
            another, the original one is classified as Missing.
          </p>
          <p>We then combine those classifications into one piece of GPP evidence:</p>
          <ul className="lm-list">
            <li>If all the conclusive fields agree, that is the GPP result.</li>
            <li>Fields that are Other are set aside, and the conclusive ones decide.</li>
            <li>
              If one field shows Opted Out and another Did Not Opt Out, the GPP result is
              Inconclusive, and so are the technical and overall results.
            </li>
          </ul>
        </Expandable>

        <Expandable id={FAQ.usps.id} summary={FAQ.usps.question}>
          <p>
            The US Privacy String (USPS) is deprecated: IAB Tech Lab replaced it with GPP. We
            don’t know whether every ad network that once read it still responds to it, so it
            isn’t fully reliable evidence of an opt-out. For that reason, we don’t use it to
            calculate a site’s compliance result.
          </p>
          <p>
            We still collect it because it remains widely used, and some major ad platforms say
            they still respond to it. For example,{" "}
            <ExtLink href={URLS.gamUsps}>Google Ad Manager says</ExtLink> it continues to read the
            string to support its partners, although it recommends moving to GPP. That makes USPS
            helpful information to have and track, so we classify it and show it in our charts and
            table.
          </p>
        </Expandable>

        <Expandable id={FAQ.differ.id} summary={FAQ.differ.question}>
          <p>
            Many sites decide how to respond based on where a visitor appears to be, and the laws
            differ by state. We also analyze only the GPP sections for the state being crawled.
            Over time, sites can change their code, their consent banner or their Well-known file.
            A page may also load differently from one visit to the next. A result describes what we
            observed in one crawl, from one location.
          </p>
        </Expandable>

        <Expandable id={FAQ.njny.id} summary={FAQ.njny.question}>
          <p>
            Our New Jersey crawl runs through a VPN server that is physically in New Jersey, but its
            IP address geolocates to New York, so websites may treat the crawler as a New York
            visitor. We label that data NJ/NY to show both.{" "}
            <LinkButton onClick={() => onNavigateToNJIssue?.(FAQ.njny.id)}>
              Read our NJ/NY investigation
            </LinkButton>
            .
          </p>
        </Expandable>
      </section>
    </div>
  );
}