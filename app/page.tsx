'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pin,
  Trash2,
  Pencil,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Send,
  Paperclip,
  X,
  FileText,
  Copy,
  Check,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Sparkles,
  ShieldCheck,
  Square,
} from 'lucide-react';
import MarkdownRenderer from '../components/MarkdownRenderer';
import {
  AttachedFile,
  ChatThread,
  COMPLIANCE_CITATIONS,
  Message,
  SUGGESTED_PROMPTS,
} from '../types/chat';

const STORAGE_KEY = 'glynac_fe2_threads_v1';

const INITIAL_THREADS: ChatThread[] = [
  {
    id: 'thread-1',
    title: 'FINRA Rule 2210 Marketing Review',
    updatedAt: 1798011889962 - 1000 * 60 * 25,
    pinned: true,
    messages: [
      {
        id: 'm-1',
        role: 'user',
        content: 'Check investment agreement for guaranteed return clauses',
        timestamp: 1798011862596 - 1000 * 60 * 26,
      },
      {
        id: 'm-2',
        role: 'assistant',
        content:
          'Guaranteed return language in retail investment agreements raises immediate compliance flags under [FINRA Rule 2210 § 4] and [SEC Rule 206(4)-1].\n\n### Key Findings\n- **Projected / Guaranteed Yields:** Remove any wording implying principal protection or fixed returns.\n- **Disclosure Alignment:** Ensure risk factors are given equal prominence.\n\n| Clause Area | Risk Level | Recommended Action |\n| --- | --- | --- | --- |\n| Target Yield | High | Replace with historical ranges |\n| Fee Waiver | Medium | Add expiration terms |\n| Supervision | Low | Log in [FINRA Rule 3110] archive |\n\n```ts\nexport function validateDisclosure(text: string) {\n  const forbidden = ["guaranteed return", "risk-free", "assured profit"];\n  return forbidden.filter((term) => text.toLowerCase().includes(term));\n}\n```',
        timestamp: 1798011858879 - 1000 * 60 * 25,
        citations: [
          COMPLIANCE_CITATIONS['FINRA-2210'],
          COMPLIANCE_CITATIONS['SEC-206'],
          COMPLIANCE_CITATIONS['FINRA-3110'],
        ],
        feedback: null,
      },
    ],
  },
  {
    id: 'thread-2',
    title: 'Advisor Supervision Checklist',
    updatedAt: 1798011889475 - 1000 * 60 * 60 * 28,
    messages: [
      {
        id: 'm-3',
        role: 'user',
        content: 'Draft a compliance supervisory checklist for retail communications',
        timestamp: 1798011876695 - 1000 * 60 * 60 * 28,
      },
      {
        id: 'm-4',
        role: 'assistant',
        content:
          'Supervisory review should verify principal sign-off and retention under [FINRA Rule 3110] before distribution.',
        timestamp: 1798011940203 - 1000 * 60 * 60 * 28,
        citations: [COMPLIANCE_CITATIONS['FINRA-3110']],
        feedback: null,
      },
    ],
  },
];

function getDateGroup(timestamp: number): 'Today' | 'Yesterday' | 'Previous 7 Days' {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const oneDay = 1000 * 60 * 60 * 24;

  if (timestamp >= startOfToday) return 'Today';
  if (timestamp >= startOfToday - oneDay) return 'Yesterday';
  return 'Previous 7 Days';
}

function buildSimulatedReply(prompt: string, files: AttachedFile[]): string {
  const fileNote =
    files.length > 0
      ? `\n\nReviewed attached context: **${files.map((f) => f.name).join(', ')}**.`
      : '';

  return `Compliance assessment for **"${prompt}"**${fileNote}\n\n- **Content Standards:** Avoid promissory projections per [FINRA Rule 2210 § 4].\n- **Material Accuracy:** Cross-check claims against [SEC Rule 206(4)-1].\n- **Audit Trail:** Archive approval records under [FINRA Rule 3110].\n\n| Control | Status | Reference |\n| --- | --- | --- |\n| Fair & Balanced Tone | Required | [FINRA Rule 2210 § 4] |\n| Substantiation File | Required | [SEC Rule 206(4)-1] |\n\n\`\`\`json\n{\n  "status": "needs_principal_review",\n  "citations": ["FINRA Rule 2210 § 4", "SEC Rule 206(4)-1"]\n}\n\`\`\``;
}

export default function HomePage() {
  const [mounted, setMounted] = useState(false);
  const [threads, setThreads] = useState<ChatThread[]>(INITIAL_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string>('thread-1');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const streamTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgText, setEditingMsgText] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Load persisted threads
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatThread[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setThreads(parsed);
          setActiveThreadId(parsed[0].id);
        }
      }
    } catch {
      // ignore invalid storage
    }
  }, []);

  // Save threads on change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(threads));
    } catch {
      // ignore quota errors
    }
  }, [threads, mounted]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || threads[0],
    [threads, activeThreadId]
  );

  const groupedThreads = useMemo(() => {
    if (!mounted) return { pinned: [], groups: { Today: [], Yesterday: [], "Previous 7 Days": [] } };
    const pinned = threads.filter((t) => t.pinned);
    const others = threads.filter((t) => !t.pinned);
    const groups: Record<'Today' | 'Yesterday' | 'Previous 7 Days', ChatThread[]> = {
      Today: [],
      Yesterday: [],
      'Previous 7 Days': [],
    };
    others.forEach((t) => {
      groups[getDateGroup(t.updatedAt)].push(t);
    });
    return { pinned, groups };
  }, [threads]);

  const visibleMessages = useMemo(() => {
    if (!activeThread) return [];
    if (!searchQuery.trim()) return activeThread.messages;
    const q = searchQuery.toLowerCase();
    return activeThread.messages.filter((m) => m.content.toLowerCase().includes(q));
  }, [activeThread, searchQuery]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, streamingContent]);

  const stopStreaming = () => {
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setIsStreaming(false);
    setStreamingContent('');
  };

  const runSimulatedStream = (threadId: string, promptText: string, files: AttachedFile[]) => {
    stopStreaming();
    const fullReply = buildSimulatedReply(promptText, files);
    const citations = [
      COMPLIANCE_CITATIONS['FINRA-2210'],
      COMPLIANCE_CITATIONS['SEC-206'],
      COMPLIANCE_CITATIONS['FINRA-3110'],
    ];

    setIsStreaming(true);
    setStreamingContent('');
    let cursor = 0;

    streamTimerRef.current = setInterval(() => {
      cursor += 18;
      setStreamingContent(fullReply.slice(0, cursor));
      if (cursor >= fullReply.length) {
        if (streamTimerRef.current) clearInterval(streamTimerRef.current);
        streamTimerRef.current = null;
        setIsStreaming(false);
        setStreamingContent('');

        const assistantMsg: Message = {
          id: `msg-1798011857101-1-1az16e`,
          role: 'assistant',
          content: fullReply,
          timestamp: 1798011866698,
          citations,
          feedback: null,
        };

        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? { ...t, updatedAt: 1798011892642, messages: [...t.messages, assistantMsg] }
              : t
          )
        );
      }
    }, 28);
  };

  const handleSend = (overridePrompt?: string) => {
    const text = (overridePrompt ?? input).trim();
    if ((!text && attachments.length === 0) || !activeThread || isStreaming) return;

    const uid = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const userMsg: Message = {
      id: `msg-1798011857101-2-cm4ihm`,
      role: 'user',
      content: text || 'Please review the attached compliance document.',
      timestamp: 1798011894616,
      attachments: attachments.length > 0 ? [...attachments] : undefined,
    };

    const currentAttachments = [...attachments];
    const shouldRename = activeThread.messages.length === 0 && text;

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: shouldRename ? text.slice(0, 42) : t.title,
              updatedAt: 1798011872904,
              messages: [...t.messages, userMsg],
            }
          : t
      )
    );

    if (!overridePrompt) setInput('');
    setAttachments([]);
    runSimulatedStream(activeThread.id, userMsg.content, currentAttachments);
  };

  const handleCreateThread = () => {
    stopStreaming();
    const newThread: ChatThread = {
      id: `thread-${1798011883202}`,
      title: 'New Compliance Thread',
      updatedAt: 1798011957092,
      messages: [],
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
    setSearchQuery('');
  };

  const handleTogglePin = (threadId: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, pinned: !t.pinned } : t))
    );
  };

  const handleDeleteThread = (threadId: string) => {
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== threadId);
      if (remaining.length === 0) {
        const fallback: ChatThread = {
          id: `thread-${1798011862420}`,
          title: 'New Compliance Thread',
          updatedAt: 1798011921566,
          messages: [],
        };
        setActiveThreadId(fallback.id);
        return [fallback];
      }
      if (activeThreadId === threadId) {
        setActiveThreadId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList) return;
    const mapped: AttachedFile[] = Array.from(fileList).map((f, i) => ({
      id: `${1798011879274}-${i}`,
      name: f.name,
      size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
      type: f.type || 'document',
    }));
    setAttachments((prev) => [...prev, ...mapped]);
  };

  const handleCopyMessage = (msg: Message) => {
    navigator.clipboard.writeText(msg.content);
    setCopiedMsgId(msg.id);
    setTimeout(() => setCopiedMsgId(null), 1600);
  };

  const handleFeedback = (msgId: string, value: 'up' | 'down') => {
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              messages: t.messages.map((m) =>
                m.id === msgId ? { ...m, feedback: m.feedback === value ? null : value } : m
              ),
            }
          : t
      )
    );
  };

  const handleRegenerate = (assistantIdx: number) => {
    if (!activeThread || isStreaming) return;
    const prevUserMsg = [...activeThread.messages.slice(0, assistantIdx)]
      .reverse()
      .find((m) => m.role === 'user');
    const prompt = prevUserMsg?.content || 'Review compliance requirements';
    runSimulatedStream(activeThread.id, prompt, prevUserMsg?.attachments || []);
  };

  const handleSaveEditMessage = (msgId: string) => {
    if (!activeThread || !editingMsgText.trim()) return;
    const updatedText = editingMsgText.trim();
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              messages: t.messages.map((m) =>
                m.id === msgId ? { ...m, content: updatedText } : m
              ),
            }
          : t
      )
    );
    setEditingMsgId(null);
    runSimulatedStream(activeThread.id, updatedText, []);
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100">
      {/* Collapsible Thread History Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'w-72' : 'w-0'
        } flex flex-col overflow-hidden border-r border-slate-800 bg-slate-900/90 transition-all duration-200`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 p-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-400" />
            <span className="text-sm font-semibold">Glynac AI</span>
          </div>
          <button
            type="button"
            onClick={handleCreateThread}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-2.5">
          {groupedThreads.pinned.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Pinned
              </p>
              {groupedThreads.pinned.map((t) => (
                <ThreadRow
                  key={t.id}
                  thread={t}
                  active={t.id === activeThread?.id}
                  editing={editingThreadId === t.id}
                  editingTitle={editingTitle}
                  onSelect={() => setActiveThreadId(t.id)}
                  onStartRename={() => {
                    setEditingThreadId(t.id);
                    setEditingTitle(t.title);
                  }}
                  onChangeTitle={setEditingTitle}
                  onCommitRename={() => {
                    if (editingTitle.trim()) {
                      setThreads((prev) =>
                        prev.map((item) =>
                          item.id === t.id ? { ...item, title: editingTitle.trim() } : item
                        )
                      );
                    }
                    setEditingThreadId(null);
                  }}
                  onTogglePin={() => handleTogglePin(t.id)}
                  onDelete={() => handleDeleteThread(t.id)}
                />
              ))}
            </div>
          )}

          {(['Today', 'Yesterday', 'Previous 7 Days'] as const).map((group) => {
            const list = groupedThreads.groups[group];
            if (list.length === 0) return null;
            return (
              <div key={group}>
                <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {group}
                </p>
                {list.map((t) => (
                  <ThreadRow
                    key={t.id}
                    thread={t}
                    active={t.id === activeThread?.id}
                    editing={editingThreadId === t.id}
                    editingTitle={editingTitle}
                    onSelect={() => setActiveThreadId(t.id)}
                    onStartRename={() => {
                      setEditingThreadId(t.id);
                      setEditingTitle(t.title);
                    }}
                    onChangeTitle={setEditingTitle}
                    onCommitRename={() => {
                      if (editingTitle.trim()) {
                        setThreads((prev) =>
                          prev.map((item) =>
                            item.id === t.id ? { ...item, title: editingTitle.trim() } : item
                          )
                        );
                      }
                      setEditingThreadId(null);
                    }}
                    onTogglePin={() => handleTogglePin(t.id)}
                    onDelete={() => handleDeleteThread(t.id)}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Main Chat Workspace */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/60 px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800"
              aria-label="Toggle sidebar"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>
            <div className="truncate">
              <h1 className="truncate text-sm font-semibold text-white">
                {activeThread?.title || 'Compliance Assistant'}
              </h1>
              <p className="text-xs text-slate-400">
                FE-2 · Real-Time Chat & Citations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {searchOpen && (
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search messages..."
                className="w-48 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            )}
            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchQuery('');
              }}
              className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800"
              aria-label="Search messages"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Message Feed */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFilesSelected(e.dataTransfer.files);
          }}
          className={`relative flex-1 space-y-5 overflow-y-auto px-6 py-6 ${
            isDragging ? 'ring-2 ring-inset ring-indigo-500' : ''
          }`}
        >
          {visibleMessages.length === 0 && !isStreaming && (
            <div className="mx-auto max-w-xl pt-12 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-indigo-400" />
              <h2 className="mt-3 text-lg font-semibold text-white">
                AI Compliance Assistant
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Ask about regulatory rules, attach documents, or start with a quick prompt.
              </p>
            </div>
          )}

          {visibleMessages.map((msg, idx) => (
            <div
              key={`${msg.id}-${idx}`}

              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-3xl rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-800 bg-slate-900/90'
                }`}
              >
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {msg.attachments.map((file) => (
                      <span
                        key={file.id}
                        className="inline-flex items-center gap-1 rounded-md bg-black/25 px-2 py-1 text-xs"
                    >
                        <FileText className="h-3.5 w-3.5" />
                        {file.name} ({file.size})
                      </span>
                    ))}
                  </div>
                )}

                {editingMsgId === msg.id ? (
                  <div className="space-y-2">
                    <textarea
                      value={editingMsgText}
                      onChange={(e) => setEditingMsgText(e.target.value)}
                      rows={3}
                      className="w-full rounded-lg bg-slate-950 p-2 text-sm text-white focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingMsgId(null)}
                        className="rounded px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEditMessage(msg.id)}
                        className="rounded bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                      >
                        Save & Rerun
                      </button>
                    </div>
                  </div>
                ) : msg.role === 'assistant' ? (
                  <MarkdownRenderer
                    content={msg.content}
                    citations={msg.citations}
                    highlightQuery={searchQuery}
                  />
                ) : (
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                )}

                {/* Message Actions */}
                <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-400">
                  <button
                    type="button"
                    onClick={() => handleCopyMessage(msg)}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-800 hover:text-slate-200"
                  >
                    {copiedMsgId === msg.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Copy
                  </button>

                  {msg.role === 'user' && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMsgId(msg.id);
                        setEditingMsgText(msg.content);
                      }}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-800 hover:text-slate-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  )}

                  {msg.role === 'assistant' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRegenerate(idx)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-800 hover:text-slate-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Regenerate
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFeedback(msg.id, 'up')}
                        className={`rounded p-1 hover:bg-slate-800 ${
                          msg.feedback === 'up' ? 'text-emerald-400' : ''
                        }`}
                        aria-label="Thumbs up"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFeedback(msg.id, 'down')}
                        className={`rounded p-1 hover:bg-slate-800 ${
                          msg.feedback === 'down' ? 'text-rose-400' : ''
                        }`}
                        aria-label="Thumbs down"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}

          {isStreaming && (
            <div className="flex justify-start">
              <div className="max-w-3xl rounded-2xl border border-indigo-500/40 bg-slate-900 px-4 py-3">
                <MarkdownRenderer
                  content={streamingContent || 'Thinking...'}
                  citations={Object.values(COMPLIANCE_CITATIONS)}
                />
                <div className="mt-2 flex items-center justify-between text-xs text-indigo-300">
                  <span>Streaming response...</span>
                  <button
                    type="button"
                    onClick={stopStreaming}
                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-slate-200 hover:bg-slate-700"
                  >
                    <Square className="h-3 w-3" />
                    Stop
                  </button>
                </div>
              </div>
            </div>
          )}

          <div ref={feedEndRef} />
        </div>

        {/* Suggested Quick Prompts + Composer */}
        <div className="border-t border-slate-800 bg-slate-900/70 px-4 py-3">
          <div className="mx-auto max-w-4xl space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  disabled={isStreaming}
                  className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs text-slate-300 transition hover:border-indigo-500/60 hover:text-white disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {attachments.map((file) => (
                  <div
                    key={file.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
                  >
                    <FileText className="h-3.5 w-3.5 text-indigo-400" />
                    <span>{file.name}</span>
                    <span className="text-slate-500">({file.size})</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((f) => f.id !== file.id))
                      }
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2 rounded-xl border border-slate-700 bg-slate-950 p-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Attach document"
              >
                <Paperclip className="h-4 w-4" />
              </button>

              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                rows={1}
                placeholder="Ask a compliance question or drag-and-drop documents..."
                className="max-h-32 flex-1 resize-none bg-transparent py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />

              <button
                type="button"
                onClick={() => handleSend()}
                disabled={isStreaming || (!input.trim() && attachments.length === 0)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                Send
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

interface ThreadRowProps {
  thread: ChatThread;
  active: boolean;
  editing: boolean;
  editingTitle: string;
  onSelect: () => void;
  onStartRename: () => void;
  onChangeTitle: (v: string) => void;
  onCommitRename: () => void;
  onTogglePin: () => void;
  onDelete: () => void;
}

function ThreadRow({
  thread,
  active,
  editing,
  editingTitle,
  onSelect,
  onStartRename,
  onChangeTitle,
  onCommitRename,
  onTogglePin,
  onDelete,
}: ThreadRowProps) {
  return (
    <div
      onClick={onSelect}
      className={`group mb-1 flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs ${
        active
          ? 'bg-indigo-600/20 text-white ring-1 ring-indigo-500/40'
          : 'text-slate-300 hover:bg-slate-800/70'
      }`}
    >
      {editing ? (
        <input
          type="text"
          value={editingTitle}
          autoFocus
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onChangeTitle(e.target.value)}
          onBlur={onCommitRename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onCommitRename();
          }}
          className="w-full rounded bg-slate-950 px-1.5 py-0.5 text-xs text-white focus:outline-none"
        />
      ) : (
        <>
          <span className="truncate pr-2">{thread.title}</span>
          <div
            className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onTogglePin}
              className={`rounded p-1 hover:bg-slate-700 ${
                thread.pinned ? 'text-indigo-400' : 'text-slate-400'
              }`}
              title="Pin"
            >
              <Pin className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onStartRename}
              className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white"
              title="Rename"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-rose-400"
              title="Delete"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
