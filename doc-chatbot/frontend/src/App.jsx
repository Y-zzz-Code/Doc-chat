import { useState, useRef, useEffect } from "react";

const API = process.env.REACT_APP_API || "http://localhost:8000";

export default function App() {
  const [docs, setDocs] = useState([]);
  const [activeDoc, setActiveDoc] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    setError("");
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch(`${API}/upload`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      setDocs((prev) => [...prev.filter((d) => d.doc_id !== data.doc_id), data]);
      setActiveDoc(data.doc_id);
      setMessages([]);
    } catch (err) {
      setError(err.message);
    }
    setUploading(false);
    e.target.value = "";
  }

  async function handleDelete(docId) {
    await fetch(`${API}/documents/${encodeURIComponent(docId)}`, { method: "DELETE" });
    setDocs((prev) => prev.filter((d) => d.doc_id !== docId));
    if (activeDoc === docId) {
      setActiveDoc(null);
      setMessages([]);
    }
  }

  async function handleSend() {
    if (!input.trim() || !activeDoc || loading) return;
    const question = input.trim();
    setInput("");
    setError("");
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    const newMessages = [...messages, { role: "user", content: question }];
    setMessages(newMessages);
    setLoading(true);
    try {
      const res = await fetch(`${API}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ doc_id: activeDoc, question, history }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Chat error");
      setMessages([...newMessages, { role: "assistant", content: data.answer }]);
    } catch (err) {
      setError(err.message);
      setMessages([...newMessages, { role: "assistant", content: "❌ " + err.message }]);
    }
    setLoading(false);
  }

  return (
    <div style={styles.app}>
      {/* Sidebar */}
      <aside style={styles.sidebar}>
        <div style={styles.logo}>📄 DocChat</div>
        <button style={styles.uploadBtn} onClick={() => fileRef.current.click()} disabled={uploading}>
          {uploading ? "Uploading…" : "+ Upload Document"}
        </button>
        <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" style={{ display: "none" }} onChange={handleUpload} />
        <p style={styles.sectionLabel}>DOCUMENTS</p>
        <div style={styles.docList}>
          {docs.length === 0 && <p style={styles.noDoc}>No documents yet</p>}
          {docs.map((d) => (
            <div
              key={d.doc_id}
              style={{ ...styles.docItem, ...(activeDoc === d.doc_id ? styles.docItemActive : {}) }}
              onClick={() => { setActiveDoc(d.doc_id); setMessages([]); setError(""); }}
            >
              <span style={styles.docIcon}>📄</span>
              <div style={styles.docInfo}>
                <span style={styles.docName}>{d.doc_id}</span>
                <span style={styles.docMeta}>{(d.chars / 1000).toFixed(1)}k chars</span>
              </div>
              <button
                style={styles.deleteBtn}
                onClick={(e) => { e.stopPropagation(); handleDelete(d.doc_id); }}
                title="Delete"
              >✕</button>
            </div>
          ))}
        </div>
        <div style={styles.sidebarFooter}>
          <span style={styles.badge}>⚡ Powered by Kynex Tech</span>
          <span style={styles.badge}>🦙 Llama 3.3 70B</span>
        </div>
      </aside>

      {/* Main Chat */}
      <main style={styles.main}>
        {!activeDoc ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>🗂️</div>
            <h2 style={styles.emptyTitle}>No document selected</h2>
            <p style={styles.emptyText}>Upload a PDF, DOCX, or TXT file and start asking questions</p>
            <button style={styles.uploadBtnMain} onClick={() => fileRef.current.click()}>
              + Upload Document
            </button>
          </div>
        ) : (
          <>
            <div style={styles.chatHeader}>
              <span>💬 Chatting with: <strong>{activeDoc}</strong></span>
              <button style={styles.clearBtn} onClick={() => setMessages([])}>Clear Chat</button>
            </div>

            {error && <div style={styles.errorBanner}>⚠️ {error}</div>}

            <div style={styles.messages}>
              {messages.length === 0 && (
                <div style={styles.startHint}>Ask anything about <strong>{activeDoc}</strong></div>
              )}
              {messages.map((m, i) => (
                <div key={i} style={{ ...styles.bubbleWrap, justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                  <div style={{ ...styles.bubble, ...(m.role === "user" ? styles.userBubble : styles.botBubble) }}>
                    <span style={styles.roleLabel}>{m.role === "user" ? "You" : "🤖 AI"}</span>
                    <p style={styles.msgText}>{m.content}</p>
                  </div>
                </div>
              ))}
              {loading && (
                <div style={{ ...styles.bubbleWrap, justifyContent: "flex-start" }}>
                  <div style={{ ...styles.bubble, ...styles.botBubble }}>
                    <span style={styles.roleLabel}>🤖 AI</span>
                    <p style={{ ...styles.msgText, color: "#888" }}>Thinking…</p>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div style={styles.inputRow}>
              <input
                style={styles.input}
                placeholder={`Ask something about ${activeDoc}…`}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                disabled={loading}
              />
              <button style={{ ...styles.sendBtn, opacity: (!input.trim() || loading) ? 0.5 : 1 }}
                onClick={handleSend} disabled={loading || !input.trim()}>
                ➤
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

const styles = {
  app: { display: "flex", height: "100vh", fontFamily: "'Segoe UI', sans-serif", background: "#f4f6fb", overflow: "hidden" },

  // Sidebar
  sidebar: { width: 270, background: "#1e1e2e", color: "#cdd6f4", display: "flex", flexDirection: "column", padding: "20px 14px", gap: 10, flexShrink: 0 },
  logo: { fontSize: 22, fontWeight: 800, color: "#cba6f7", marginBottom: 4, letterSpacing: "-0.5px" },
  uploadBtn: { background: "#cba6f7", color: "#1e1e2e", border: "none", borderRadius: 8, padding: "10px 0", fontWeight: 700, cursor: "pointer", fontSize: 14, transition: "opacity 0.2s" },
  sectionLabel: { fontSize: 10, fontWeight: 700, color: "#585b70", letterSpacing: 1.5, margin: "8px 0 4px 4px" },
  docList: { flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 },
  noDoc: { color: "#585b70", fontSize: 13, textAlign: "center", marginTop: 20 },
  docItem: { display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 8, cursor: "pointer", background: "#313244", transition: "background 0.15s" },
  docItemActive: { background: "#45475a", borderLeft: "3px solid #cba6f7" },
  docIcon: { fontSize: 18, flexShrink: 0 },
  docInfo: { flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" },
  docName: { fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  docMeta: { fontSize: 10, color: "#6c7086" },
  deleteBtn: { background: "none", border: "none", color: "#6c7086", cursor: "pointer", fontSize: 12, padding: "2px 4px", borderRadius: 4, flexShrink: 0 },
  sidebarFooter: { display: "flex", flexDirection: "column", gap: 4, paddingTop: 8, borderTop: "1px solid #313244" },
  badge: { fontSize: 11, color: "#6c7086", textAlign: "center" },

  // Main
  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
  empty: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#888", gap: 10 },
  emptyIcon: { fontSize: 64 },
  emptyTitle: { margin: 0, fontSize: 20, color: "#374151" },
  emptyText: { margin: 0, fontSize: 14, color: "#9ca3af" },
  uploadBtnMain: { marginTop: 8, background: "#7c3aed", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontWeight: 600, cursor: "pointer", fontSize: 14 },

  chatHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 20px", background: "#fff", borderBottom: "1px solid #e5e7eb", fontSize: 14, color: "#374151", flexShrink: 0 },
  clearBtn: { background: "none", border: "1px solid #e5e7eb", borderRadius: 6, padding: "4px 10px", fontSize: 12, cursor: "pointer", color: "#6b7280" },

  errorBanner: { background: "#fef2f2", color: "#dc2626", padding: "8px 20px", fontSize: 13, borderBottom: "1px solid #fecaca", flexShrink: 0 },

  messages: { flex: 1, overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: 14 },
  startHint: { textAlign: "center", color: "#9ca3af", fontSize: 14, marginTop: 40 },
  bubbleWrap: { display: "flex" },
  bubble: { maxWidth: "70%", padding: "12px 16px", borderRadius: 14, lineHeight: 1.6 },
  userBubble: { background: "#ede9fe", borderBottomRightRadius: 4 },
  botBubble: { background: "#fff", border: "1px solid #e5e7eb", borderBottomLeftRadius: 4 },
  roleLabel: { fontSize: 10, fontWeight: 700, textTransform: "uppercase", color: "#888", display: "block", marginBottom: 4 },
  msgText: { margin: 0, fontSize: 14, whiteSpace: "pre-wrap", color: "#1f2937" },

  inputRow: { display: "flex", gap: 8, padding: "14px 20px", background: "#fff", borderTop: "1px solid #e5e7eb", flexShrink: 0 },
  input: { flex: 1, border: "1px solid #d1d5db", borderRadius: 10, padding: "10px 14px", fontSize: 14, outline: "none", background: "#f9fafb" },
  sendBtn: { background: "#7c3aed", color: "#fff", border: "none", borderRadius: 10, padding: "10px 18px", fontWeight: 700, cursor: "pointer", fontSize: 16, transition: "opacity 0.2s" },
};
