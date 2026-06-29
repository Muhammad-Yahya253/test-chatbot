"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquare, Plus, Trash2, Send, Smile, Loader2 } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeProvider";
import { useGeminiStream } from "@/hooks/use-gemini-stream";
import {
  useListConversations,
  useCreateConversation,
  useDeleteConversation,
  useListMessages,
  conversationsKey,
} from "@/hooks/use-api";
import { MarkdownMessage } from "@/components/MarkdownMessage";
import { EmojiPicker } from "@/components/EmojiPicker";
import { ImageUploadButton, ImagePreview, type AttachedImage } from "@/components/ImageUpload";

const PROMPT_CARDS = [
  { icon: "🔭", text: "Explain quantum entanglement" },
  { icon: "💻", text: "Write a Python sorting algorithm" },
  { icon: "✈️", text: "Plan a 7-day trip to Japan" },
  { icon: "🎷", text: "Summarize the history of jazz" },
];

// ── styles ──────────────────────────────────────────────────────────────────
const S = {
  root: {
    display: "flex" as const,
    height: "100dvh",
    width: "100%",
    overflow: "hidden",
  },
  sidebar: {
    width: "280px",
    minWidth: "280px",
    display: "flex" as const,
    flexDirection: "column" as const,
    height: "100%",
    borderRight: "1px solid hsl(var(--sidebar-border))",
    backgroundColor: "hsl(var(--sidebar))",
  },
  main: {
    flex: 1,
    minWidth: 0,
    display: "flex" as const,
    flexDirection: "column" as const,
    height: "100%",
    backgroundColor: "hsl(var(--background))",
    position: "relative" as const,
    overflow: "hidden",
  },
  msgArea: {
    flex: 1,
    overflowY: "auto" as const,
    paddingBottom: "200px",
  },
  inputWrap: {
    position: "absolute" as const,
    bottom: 0,
    left: 0,
    right: 0,
    padding: "12px 16px 16px",
    background: "linear-gradient(to top, hsl(var(--background)) 75%, transparent)",
    zIndex: 10,
  },
  inputInner: {
    maxWidth: "740px",
    margin: "0 auto",
    width: "100%",
  },
  inputBox: {
    backgroundColor: "hsl(var(--card))",
    border: "1px solid hsl(var(--border))",
    borderRadius: "18px",
    boxShadow: "0 2px 16px rgba(0,0,0,0.10)",
    display: "flex" as const,
    flexDirection: "column" as const,
  },
};

export default function ChatPage() {
  const queryClient = useQueryClient();
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [attachedImage, setAttachedImage] = useState<AttachedImage | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: conversations, isLoading: loadingConvs } = useListConversations();
  const { data: messages, isLoading: loadingMsgs } = useListMessages(activeConvId ?? 0);
  const createConv = useCreateConversation();
  const deleteConv = useDeleteConversation();
  const { streamMessage, isStreaming, streamContent, isThinking } = useGeminiStream();

  // auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  }, [input]);

  // scroll to bottom whenever messages or streaming content changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamContent, isThinking]);

  const handleSend = useCallback(async () => {
    if ((!input.trim() && !attachedImage) || isStreaming) return;
    const text = input.trim() || "What's in this image?";
    const img = attachedImage;
    setInput("");
    setAttachedImage(null);

    if (!activeConvId) {
      const title = text.split(" ").slice(0, 6).join(" ");
      createConv.mutate(title, {
        onSuccess: (conv) => {
          setActiveConvId(conv.id);
          queryClient.invalidateQueries({ queryKey: conversationsKey });
          streamMessage(conv.id, text, img?.base64, img?.mimeType);
        },
      });
    } else {
      streamMessage(activeConvId, text, img?.base64, img?.mimeType);
    }
  }, [input, attachedImage, isStreaming, activeConvId, createConv, queryClient, streamMessage]);

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteConv.mutate(id, {
      onSuccess: () => {
        if (activeConvId === id) setActiveConvId(null);
        queryClient.invalidateQueries({ queryKey: conversationsKey });
      },
    });
  };

  const canSend = (input.trim().length > 0 || !!attachedImage) && !isStreaming;
  const filtered = conversations?.filter(
    (c) => !search || c.title.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  // All messages to show: persisted + streaming tail
  const allMessages = messages ?? [];

  return (
    <div style={S.root}>

      {/* ── Sidebar ── */}
      <aside style={S.sidebar}>
        {/* Header */}
        <div style={{ padding: "16px 16px 12px", display: "flex", alignItems: "center", gap: "10px" }}>
          <Logo size="sm" />
          <span style={{ fontWeight: 600, fontSize: "17px", color: "hsl(var(--sidebar-foreground))", letterSpacing: "-0.01em" }}>
            Lumina AI
          </span>
        </div>

        {/* New Chat */}
        <div style={{ padding: "0 10px 10px" }}>
          <button
            onClick={() => { setActiveConvId(null); setInput(""); setAttachedImage(null); }}
            style={{
              width: "100%", display: "flex", alignItems: "center", gap: "8px",
              height: "38px", padding: "0 14px", borderRadius: "10px", border: "none",
              background: "hsl(var(--sidebar-primary))", color: "hsl(var(--sidebar-primary-foreground))",
              fontWeight: 500, fontSize: "13px", cursor: "pointer", fontFamily: "inherit",
            }}
          >
            <Plus style={{ width: "15px", height: "15px" }} />
            New Chat
          </button>
        </div>

        {/* Search */}
        <div style={{ padding: "0 10px 8px" }}>
          <div style={{ position: "relative" }}>
            <svg style={{ position: "absolute", left: "9px", top: "50%", transform: "translateY(-50%)", width: "13px", height: "13px", opacity: 0.4, color: "hsl(var(--muted-foreground))" }}
              xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
            </svg>
            <input
              value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chats…"
              style={{
                width: "100%", boxSizing: "border-box", background: "hsl(var(--muted) / 0.5)",
                border: "1px solid hsl(var(--border))", borderRadius: "8px",
                padding: "6px 10px 6px 28px", fontSize: "12px",
                color: "hsl(var(--foreground))", outline: "none", fontFamily: "inherit",
              }}
            />
          </div>
        </div>

        {/* Conversation list */}
        <div style={{ flex: 1, overflowY: "auto", padding: "2px 6px" }}>
          {loadingConvs ? (
            <div style={{ display: "flex", justifyContent: "center", padding: "20px" }}>
              <Loader2 style={{ width: "18px", height: "18px", animation: "spin 1s linear infinite", color: "hsl(var(--muted-foreground))" }} />
            </div>
          ) : !filtered.length ? (
            <p style={{ fontSize: "12px", color: "hsl(var(--muted-foreground))", textAlign: "center", padding: "20px 12px", opacity: 0.5 }}>
              {search ? "No results" : "No chats yet"}
            </p>
          ) : (
            <AnimatePresence initial={false}>
              {filtered.map((conv, i) => (
                <motion.div
                  key={conv.id}
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.15, delay: i * 0.025 }}
                  onClick={() => setActiveConvId(conv.id)}
                  style={{
                    position: "relative", display: "flex", alignItems: "center",
                    padding: "8px 10px", borderRadius: "10px", cursor: "pointer", marginBottom: "1px",
                    background: activeConvId === conv.id ? "hsl(var(--sidebar-accent))" : "transparent",
                    color: activeConvId === conv.id ? "hsl(var(--sidebar-accent-foreground))" : "hsl(var(--muted-foreground))",
                    transition: "background 0.12s",
                  }}
                  onMouseEnter={(e) => { if (activeConvId !== conv.id) e.currentTarget.style.background = "hsl(var(--sidebar-accent) / 0.5)"; }}
                  onMouseLeave={(e) => { if (activeConvId !== conv.id) e.currentTarget.style.background = "transparent"; }}
                >
                  <MessageSquare style={{ width: "14px", height: "14px", flexShrink: 0, marginRight: "8px", opacity: 0.55 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: "13px", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {conv.title || "New Chat"}
                    </div>
                    <div style={{ fontSize: "11px", opacity: 0.45, marginTop: "1px" }}>
                      {formatDistanceToNow(new Date(conv.createdAt), { addSuffix: true })}
                    </div>
                  </div>
                  <button
                    onClick={(e) => handleDelete(conv.id, e)}
                    style={{
                      position: "absolute", right: "6px", padding: "5px", borderRadius: "6px",
                      border: "none", background: "transparent", cursor: "pointer",
                      color: "hsl(var(--muted-foreground))", opacity: 0, transition: "opacity 0.12s",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
                    onMouseLeave={(e) => (e.currentTarget.style.opacity = "0")}
                    onFocus={(e) => (e.currentTarget.style.opacity = "1")}
                    onBlur={(e) => (e.currentTarget.style.opacity = "0")}
                  >
                    <Trash2 style={{ width: "13px", height: "13px" }} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>

        {/* Theme */}
        <div style={{ padding: "10px", borderTop: "1px solid hsl(var(--sidebar-border))" }}>
          <ThemeToggle />
        </div>
      </aside>

      {/* ── Main ── */}
      <main style={S.main}>

        {/* Messages */}
        <div style={S.msgArea}>
          {!activeConvId ? (
            /* Welcome screen */
            <div style={{ minHeight: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 32px", maxWidth: "640px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
              <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.45 }}
                style={{ marginBottom: "20px" }}>
                <Logo size="lg" />
              </motion.div>
              <motion.h1 initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.4, delay: 0.08 }}
                style={{ fontSize: "26px", fontWeight: 700, textAlign: "center", margin: "0 0 8px", color: "hsl(var(--foreground))" }}>
                What would you like to explore?
              </motion.h1>
              <motion.p initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.35, delay: 0.15 }}
                style={{ color: "hsl(var(--muted-foreground))", textAlign: "center", margin: "0 0 36px", fontSize: "14px" }}>
                Ask anything — Lumina AI is powered by Gemini.
              </motion.p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "10px", width: "100%" }}>
                {PROMPT_CARDS.map((card, i) => (
                  <motion.button key={i}
                    initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.32, delay: 0.2 + i * 0.06 }}
                    whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                    onClick={() => { setInput(card.text); textareaRef.current?.focus(); }}
                    style={{
                      padding: "14px 16px", borderRadius: "14px", border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--card))", textAlign: "left", cursor: "pointer", fontFamily: "inherit",
                    }}
                  >
                    <span style={{ fontSize: "20px", display: "block", marginBottom: "6px" }}>{card.icon}</span>
                    <p style={{ fontSize: "13px", fontWeight: 500, color: "hsl(var(--card-foreground))", margin: 0 }}>{card.text}</p>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            /* Chat messages */
            <div style={{ maxWidth: "740px", margin: "0 auto", width: "100%", padding: "32px 16px 16px", display: "flex", flexDirection: "column", gap: "20px", boxSizing: "border-box" }}>
              {loadingMsgs ? (
                <div style={{ display: "flex", justifyContent: "center", padding: "40px" }}>
                  <Loader2 style={{ width: "22px", height: "22px", animation: "spin 1s linear infinite", color: "hsl(var(--muted-foreground))" }} />
                </div>
              ) : (
                <>
                  {/* Persisted messages */}
                  <AnimatePresence initial={false}>
                    {allMessages.map((msg) => (
                      <motion.div key={msg.id}
                        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}
                        style={{ display: "flex", gap: "10px", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}
                      >
                        {/* AI avatar */}
                        {msg.role === "assistant" && (
                          <div style={{ width: "30px", height: "30px", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", marginTop: "2px" }}>
                            <Logo size="sm" />
                          </div>
                        )}

                        {/* Bubble */}
                        <div style={{
                          maxWidth: "78%",
                          ...(msg.role === "user" ? {
                            background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))",
                            padding: "10px 14px", borderRadius: "16px", borderTopRightRadius: "4px",
                            fontSize: "14px", lineHeight: "1.6",
                          } : {
                            color: "hsl(var(--foreground))", padding: "2px 0", fontSize: "14px", lineHeight: "1.7",
                          }),
                        }}>
                          <MarkdownMessage content={msg.content} isUser={msg.role === "user"} />
                        </div>

                        {/* User avatar */}
                        {msg.role === "user" && (
                          <div style={{ width: "30px", height: "30px", flexShrink: 0, borderRadius: "50%", background: "hsl(var(--primary) / 0.18)", color: "hsl(var(--primary))", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "11px", marginTop: "2px" }}>
                            U
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>

                  {/* Live streaming row — thinking dots then text */}
                  <AnimatePresence>
                    {isStreaming && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                        style={{ display: "flex", gap: "10px", justifyContent: "flex-start" }}
                      >
                        <div style={{ width: "30px", height: "30px", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", marginTop: "2px" }}>
                          <Logo size="sm" />
                        </div>
                        <div style={{ maxWidth: "78%", color: "hsl(var(--foreground))", padding: "2px 0", fontSize: "14px", lineHeight: "1.7" }}>
                          {isThinking && !streamContent ? (
                            /* Pulsing thinking dots */
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", paddingTop: "6px" }}>
                              {[0, 1, 2].map((i) => (
                                <motion.span key={i}
                                  style={{ width: "7px", height: "7px", borderRadius: "50%", display: "inline-block", background: "hsl(var(--primary))" }}
                                  animate={{ scale: [1, 1.5, 1], opacity: [0.35, 1, 0.35] }}
                                  transition={{ duration: 0.85, repeat: Infinity, delay: i * 0.17 }}
                                />
                              ))}
                              <span style={{ fontSize: "13px", color: "hsl(var(--muted-foreground))", marginLeft: "4px" }}>Thinking…</span>
                            </div>
                          ) : (
                            /* Streaming text — letter by letter feel via fade-in on new chars */
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ duration: 0.15 }}
                            >
                              <MarkdownMessage content={streamContent} isUser={false} />
                            </motion.div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div ref={messagesEndRef} />
                </>
              )}
            </div>
          )}
        </div>

        {/* ── Input bar ── */}
        <div style={S.inputWrap}>
          <div style={S.inputInner}>
            {/* Image preview */}
            <AnimatePresence>
              {attachedImage && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                  style={{ marginBottom: "8px" }}
                >
                  <ImagePreview image={attachedImage} onRemove={() => setAttachedImage(null)} />
                </motion.div>
              )}
            </AnimatePresence>

            <div style={S.inputBox}>
              {/* Toolbar */}
              <div style={{ display: "flex", alignItems: "center", gap: "2px", padding: "8px 10px 2px", position: "relative" }}>
                <ImageUploadButton onImageSelect={setAttachedImage} />

                {/* Emoji */}
                <div style={{ position: "relative" }}>
                  <button type="button" onClick={() => setShowEmoji((v) => !v)}
                    style={{ padding: "7px", borderRadius: "50%", border: "none", background: showEmoji ? "hsl(var(--accent))" : "transparent", color: showEmoji ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))", cursor: "pointer" }}>
                    <Smile style={{ width: "18px", height: "18px" }} />
                  </button>
                  <AnimatePresence>
                    {showEmoji && (
                      <motion.div initial={{ opacity: 0, scale: 0.94, y: 4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 4 }} transition={{ duration: 0.11 }}
                        style={{ position: "absolute", bottom: "calc(100% + 6px)", left: 0, zIndex: 50 }}>
                        <EmojiPicker onSelect={(emoji) => { setInput((p) => p + emoji); textareaRef.current?.focus(); }} onClose={() => setShowEmoji(false)} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Textarea */}
              <textarea
                ref={textareaRef} value={input}
                onChange={(e) => setInput(e.target.value)} onKeyDown={handleKey}
                placeholder="Message Lumina AI…" rows={1}
                style={{
                  width: "100%", boxSizing: "border-box", background: "transparent", border: "none",
                  resize: "none", outline: "none", padding: "4px 14px 8px",
                  fontSize: "14px", color: "hsl(var(--foreground))", lineHeight: "1.6",
                  minHeight: "44px", maxHeight: "160px", fontFamily: "inherit",
                }}
              />

              {/* Send row */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 12px 10px" }}>
                <span style={{ fontSize: "10px", color: "hsl(var(--muted-foreground))", opacity: 0.45 }}>
                  Enter to send · Shift+Enter for newline
                </span>
                <motion.button
                  whileTap={{ scale: 0.86 }} onClick={handleSend} disabled={!canSend}
                  style={{
                    width: "34px", height: "34px", borderRadius: "50%", border: "none",
                    background: canSend ? "hsl(var(--primary))" : "hsl(var(--muted))",
                    color: canSend ? "hsl(var(--primary-foreground))" : "hsl(var(--muted-foreground))",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    cursor: canSend ? "pointer" : "not-allowed", opacity: canSend ? 1 : 0.45,
                    transition: "all 0.15s", flexShrink: 0,
                  }}
                >
                  {isStreaming
                    ? <Loader2 style={{ width: "15px", height: "15px", animation: "spin 1s linear infinite" }} />
                    : <Send style={{ width: "15px", height: "15px" }} />}
                </motion.button>
              </div>
            </div>

            <p style={{ textAlign: "center", marginTop: "6px", fontSize: "10px", color: "hsl(var(--muted-foreground))", opacity: 0.4 }}>
              Lumina AI can make mistakes. Consider verifying important information.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
