import { useState, useEffect, useRef, useCallback, useMemo } from "react";

const API_URL = "https://jsonplaceholder.typicode.com/users";

// Small helper so formatting is not repeated (pure function, no side effects)
const formatTime = (date) =>
  date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function Dashboard() {
  // ---------- State ----------
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastRefreshed, setLastRefreshed] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0); // bumping this re-runs the fetch effect

  const [search, setSearch] = useState("");
  const [company, setCompany] = useState("all");

  const [now, setNow] = useState(() => new Date());
  const [windowWidth, setWindowWidth] = useState(() => window.innerWidth);

  const searchRef = useRef(null);

  // ---------- 1. Fetch data (initial load + manual refresh) ----------
  // Runs on mount and again only when refreshKey changes.
  // An AbortController cancels the request on unmount / re-run,
  // which prevents state updates on an unmounted component and
  // stops duplicate, overlapping API requests.
  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(API_URL, { signal: controller.signal });
        if (!res.ok) throw new Error(`Server responded with status ${res.status}`);
        const data = await res.json();
        setUsers(data);
        setLastRefreshed(new Date());
      } catch (err) {
        if (err.name === "AbortError") return; // cancelled: ignore, do not set state
        setError(err.message || "Something went wrong while loading data.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadUsers();

    // Cleanup: abort in-flight request
    return () => controller.abort();
  }, [refreshKey]);

  // ---------- 2. Dashboard clock (timer + cleanup) ----------
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id); // stops the timer on unmount
  }, []);

  // ---------- 3. Window resize listener (add + remove) ----------
  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // ---------- 4. Keyboard shortcut: press "/" to focus search ----------
  useEffect(() => {
    const onKeyDown = (e) => {
      const typing = ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // ---------- 5. Document title reflects current results ----------
  // (a real side effect: it touches something outside React)
  // Defined after filtering below, see effect there.

  // ---------- Derived data (computed during render, NOT in an effect) ----------
  // Search + filter are derived from state, so no extra effect or API call is needed.
  const companies = useMemo(
    () => ["all", ...new Set(users.map((u) => u.company.name))].sort((a, b) =>
      a === "all" ? -1 : b === "all" ? 1 : a.localeCompare(b)
    ),
    [users]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q);
      const matchesCompany = company === "all" || u.company.name === company;
      return matchesSearch && matchesCompany;
    });
  }, [users, search, company]);

  useEffect(() => {
    document.title = `Dashboard (${filtered.length} employees)`;
    return () => {
      document.title = "React App";
    };
  }, [filtered.length]);

  const handleRefresh = useCallback(() => {
    if (loading) return; // prevents unnecessary / duplicate requests
    setRefreshKey((k) => k + 1);
  }, [loading]);

  const clearFilters = () => {
    setSearch("");
    setCompany("all");
  };

  const isNarrow = windowWidth < 640;

  // ---------- Render ----------
  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Employee Dashboard</h1>
          <p style={styles.sub}>
            {lastRefreshed
              ? `Last refreshed at ${formatTime(lastRefreshed)}`
              : "Waiting for first load…"}
          </p>
        </div>
        <div style={styles.clockBox} aria-live="off">
          <div style={styles.clock}>{formatTime(now)}</div>
          <div style={styles.date}>{now.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}</div>
        </div>
      </header>

      <section style={{ ...styles.controls, flexDirection: isNarrow ? "column" : "row" }}>
        <input
          ref={searchRef}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, username or email (press / to focus)"
          aria-label="Search employees"
          style={{ ...styles.input, flex: 1 }}
        />
        <select
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          aria-label="Filter by company"
          style={styles.input}
        >
          {companies.map((c) => (
            <option key={c} value={c}>
              {c === "all" ? "All companies" : c}
            </option>
          ))}
        </select>
        <button onClick={handleRefresh} disabled={loading} style={styles.button}>
          {loading ? "Loading…" : "Refresh data"}
        </button>
      </section>

      {/* Loading indicator */}
      {loading && (
        <div role="status" style={styles.notice}>
          <span style={styles.spinner} /> Loading employees…
        </div>
      )}

      {/* Error message */}
      {error && !loading && (
        <div role="alert" style={styles.error}>
          <strong>Could not load employees.</strong> {error}
          <button onClick={handleRefresh} style={{ ...styles.button, marginLeft: 12 }}>
            Try again
          </button>
        </div>
      )}

      {/* Records */}
      {!error && (
        <>
          <p style={styles.count}>
            Showing {filtered.length} of {users.length} employees
          </p>

          {!loading && filtered.length === 0 && users.length > 0 && (
            <div style={styles.notice}>
              No employees match your filters.{" "}
              <button onClick={clearFilters} style={styles.linkBtn}>
                Clear filters
              </button>
            </div>
          )}

          <div style={{ ...styles.grid, opacity: loading ? 0.5 : 1 }}>
            {filtered.map((u) => (
              <article key={u.id} style={styles.card}>
                <h2 style={styles.name}>{u.name}</h2>
                <p style={styles.meta}>@{u.username}</p>
                <p style={styles.line}>{u.email}</p>
                <p style={styles.line}>{u.phone}</p>
                <p style={styles.line}>{u.address.city}</p>
                <p style={styles.company}>{u.company.name}</p>
              </article>
            ))}
          </div>
        </>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ---------- Styles ----------
const styles = {
  page: { fontFamily: "system-ui, sans-serif", maxWidth: 1000, margin: "0 auto", padding: 24, color: "#1f2937" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap", marginBottom: 20 },
  title: { margin: 0, fontSize: 28 },
  sub: { margin: "4px 0 0", color: "#6b7280", fontSize: 14 },
  clockBox: { textAlign: "right" },
  clock: { fontSize: 28, fontVariantNumeric: "tabular-nums", fontWeight: 600 },
  date: { color: "#6b7280", fontSize: 14 },
  controls: { display: "flex", gap: 10, marginBottom: 16 },
  input: { padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 14, background: "#fff" },
  button: { padding: "10px 16px", border: "none", borderRadius: 6, background: "#2563eb", color: "#fff", fontSize: 14, cursor: "pointer" },
  linkBtn: { background: "none", border: "none", color: "#2563eb", cursor: "pointer", textDecoration: "underline", fontSize: 14, padding: 0 },
  notice: { padding: 14, background: "#f3f4f6", borderRadius: 6, marginBottom: 12, display: "flex", alignItems: "center", gap: 10 },
  spinner: { width: 16, height: 16, border: "2px solid #d1d5db", borderTopColor: "#2563eb", borderRadius: "50%", display: "inline-block", animation: "spin 0.8s linear infinite" },
  error: { padding: 14, background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca", borderRadius: 6, marginBottom: 12 },
  count: { color: "#6b7280", fontSize: 14, margin: "0 0 12px" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14, transition: "opacity .2s" },
  card: { border: "1px solid #e5e7eb", borderRadius: 8, padding: 16, background: "#fff" },
  name: { margin: 0, fontSize: 17 },
  meta: { margin: "2px 0 10px", color: "#6b7280", fontSize: 13 },
  line: { margin: "2px 0", fontSize: 14 },
  company: { margin: "10px 0 0", fontWeight: 600, fontSize: 13, color: "#2563eb" },
};
