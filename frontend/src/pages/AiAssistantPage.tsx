import React, { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  MessageSquarePlus,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ErrorBanner } from '../components/Feedback';
import { useToast } from '../components/ToastProvider';
import {
  createAiConversation,
  deleteAiConversation,
  explainDecisionWithApi,
  fetchAiConversations,
  fetchAiMessages,
  getAuthToken,
  sendAiChatMessage,
  type AiConversationItem,
} from '../services/api';

interface Message {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  meta?: string;
  tools?: string[];
  failedPrompt?: string;
}

const EXAMPLE_QUESTIONS = [
  'Which centre has the highest shortage?',
  'Explain the last allocation run.',
  'Which centre has transferable surplus?',
  'Compare equal and max-min allocation.',
  'A flood increased demand by 30%. Analyse the situation.',
  'Explain how Ramanujan partitions relate to relief-kit preparation.',
];

export const AiAssistantPage: React.FC = () => {
  const { showToast } = useToast();
  const [conversations, setConversations] = useState<AiConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'init',
      role: 'assistant',
      text: 'I am ANNA-SETU AI, powered by Google Gemini. I explain verified operational allocations, Ramanujan relief-kit configurations, and Relief Pulse redistribution plans—without altering records or inventing statistics.',
    },
  ]);

  useEffect(() => {
    if (!getAuthToken()) return;
    fetchAiConversations().then(async (list) => {
      if (list && list.length > 0) {
        setConversations(list);
        setActiveConvId(list[0].id);
        const msgs = await fetchAiMessages(list[0].id);
        if (msgs && msgs.length > 0) {
          setMessages(
            msgs.map((m) => ({
              id: String(m.id),
              role: m.role,
              text: m.content,
              meta: m.model_used ? `${m.used_gemini ? 'Gemini Live' : 'Verified Fallback'} · ${m.model_used}` : undefined,
              tools: m.tools_called,
            }))
          );
        }
      }
    });
  }, []);

  const handleNewChat = async () => {
    setError('');
    if (getAuthToken()) {
      const created = await createAiConversation(`Session ${conversations.length + 1}`);
      if (created) {
        setConversations((prev) => [created, ...prev]);
        setActiveConvId(created.id);
      }
    }
    setMessages([
      {
        id: 'init-new',
        role: 'assistant',
        text: 'Started a new conversation. Ask about relief centres, inventory, allocations, or emergency simulations.',
      },
    ]);
  };

  const handleSelectConv = async (id: number) => {
    setActiveConvId(id);
    const msgs = await fetchAiMessages(id);
    if (msgs) {
      setMessages(
        msgs.length > 0
          ? msgs.map((m) => ({
              id: String(m.id),
              role: m.role,
              text: m.content,
              meta: m.model_used ? `${m.used_gemini ? 'Gemini Live' : 'Verified Fallback'} · ${m.model_used}` : undefined,
              tools: m.tools_called,
            }))
          : [{ id: 'empty', role: 'assistant', text: 'Conversation is empty. Ask a question below.' }]
      );
    }
  };

  const handleDeleteConv = async (id: number) => {
    if (await deleteAiConversation(id)) {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) {
        setActiveConvId(null);
        setMessages([{ id: 'init', role: 'assistant', text: 'Conversation deleted.' }]);
      }
      showToast('Conversation deleted.');
    }
  };

  const sendPrompt = async (text: string) => {
    setError('');
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Please enter a question for ANNA-SETU AI.');
      return;
    }

    const userMsg: Message = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setPrompt('');
    setLoading(true);

    let convId = activeConvId;
    if (getAuthToken() && convId === null) {
      const created = await createAiConversation(trimmed.slice(0, 48));
      if (created) {
        convId = created.id;
        setActiveConvId(created.id);
        setConversations((prev) => [created, ...prev]);
      }
    }

    if (getAuthToken() && convId !== null) {
      const chatRes = await sendAiChatMessage(convId, trimmed);
      setLoading(false);
      if (chatRes.ok && chatRes.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: String(chatRes.reply!.id),
            role: 'assistant',
            text: chatRes.reply!.content,
            meta: `${chatRes.reply!.used_gemini ? 'Gemini Live' : 'Verified Fallback'} · ${chatRes.reply!.model_used ?? ''}`,
            tools: chatRes.reply!.tools_called,
          },
        ]);
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `Failed to retrieve response: ${chatRes.error ?? 'Unknown error'}.`,
          failedPrompt: trimmed,
        },
      ]);
      return;
    }

    const res = await explainDecisionWithApi(trimmed);
    setLoading(false);
    if (res.ok && res.answer) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer!,
          meta: `Verified Backend Context · ${res.model}`,
        },
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: `Live backend unavailable: ${res.error ?? 'Sign in and start FastAPI to query verified records.'}`,
        meta: 'Live Backend Unavailable',
        failedPrompt: trimmed,
      },
    ]);
  };

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Conversations & Suggested Prompts */}
      <div className="space-y-4 lg:col-span-4">
        <div className="card-surface p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Conversations</h3>
            <button type="button" onClick={handleNewChat} className="btn-emerald px-2.5 py-1.5 text-xs">
              <MessageSquarePlus className="h-3.5 w-3.5" /> New Chat
            </button>
          </div>
          {conversations.length === 0 ? (
            <p className="mt-3 text-xs text-[#526176] dark:text-[#C0CBD9]">
              No saved sessions yet. Sign in and send a message to persist history.
            </p>
          ) : (
            <ul className="mt-3 max-h-48 space-y-1.5 overflow-y-auto">
              {conversations.map((c) => (
                <li
                  key={c.id}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs ${
                    activeConvId === c.id
                      ? 'bg-[#E5F5EE] font-semibold text-[#17243A] dark:bg-[#183D35] dark:text-[#F1F5F9]'
                      : 'hover:bg-[#F7F9FC] dark:hover:bg-[#1D2C43]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectConv(c.id)}
                    className="flex-1 truncate text-left"
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConv(c.id)}
                    aria-label={`Delete ${c.title}`}
                    className="ml-2 rounded p-1 text-slate-400 hover:text-[#C43D43]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div data-tour="ai-prompts" className="card-surface p-4">
          <h3 className="text-sm font-semibold">Suggested Questions</h3>
          <div className="mt-3 space-y-2">
            {EXAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendPrompt(q)}
                className="w-full rounded-lg border border-[#DFE5EC] bg-[#F7F9FC] p-2.5 text-left text-xs font-medium text-[#17243A] transition-colors hover:border-[#087F5B] dark:border-[#304158] dark:bg-[#111C2E] dark:text-[#F1F5F9]"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Conversational Chat Console */}
      <div data-tour="ai-console" className="card-surface flex h-[600px] flex-col lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9EDF2] px-5 py-4 dark:border-[#26364C]">
          <div className="flex items-center gap-2.5">
            <Bot className="h-5 w-5 text-[#087F5B] dark:text-[#42C99A]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold">ANNA-SETU AI Intelligence Console</h2>
              <p className="text-xs text-[#526176] dark:text-[#C0CBD9]">
                Multi-turn grounded assistant · Google Gemini API
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F5EE] px-2.5 py-1 text-[11px] font-medium text-[#087F5B] dark:bg-[#183D35] dark:text-[#42C99A]">
            <ShieldCheck className="h-3.5 w-3.5" /> Read-Only Tools
          </span>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#17243A] text-white dark:bg-[#42C99A] dark:text-[#0D1422]'
                    : 'border border-[#DFE5EC] bg-[#F7F9FC] text-[#17243A] dark:border-[#304158] dark:bg-[#111C2E] dark:text-[#F1F5F9]'
                }`}
              >
                <p className="whitespace-pre-line">{m.text}</p>
                {m.tools && m.tools.length > 0 && (
                  <p className="mt-1.5 font-mono text-[10px] text-[#087F5B] dark:text-[#42C99A]">
                    Tools: {m.tools.join(', ')}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#526176] dark:text-[#94A3B8]">
                  <span>{m.meta ?? ''}</span>
                  <div className="flex items-center gap-2">
                    {m.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => copyText(m.id, m.text)}
                        className="inline-flex items-center gap-1 hover:text-[#17243A] dark:hover:text-white"
                      >
                        {copiedId === m.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copiedId === m.id ? 'Copied' : 'Copy'}
                      </button>
                    )}
                    {m.failedPrompt && (
                      <button
                        type="button"
                        onClick={() => sendPrompt(m.failedPrompt!)}
                        className="inline-flex items-center gap-1 text-[#087F5B] hover:underline dark:text-[#42C99A]"
                      >
                        <RotateCcw className="h-3 w-3" /> Retry
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <p className="text-xs text-[#526176] dark:text-[#94A3B8]">
              Querying verified backend tools and generating explanation...
            </p>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(prompt);
          }}
          className="border-t border-[#E9EDF2] p-4 dark:border-[#26364C]"
        >
          {error && (
            <div className="mb-3">
              <ErrorBanner message={error} />
            </div>
          )}
          <div className="flex gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask about shortages, allocations, Ramanujan kits, or simulations..."
              className="input-field flex-1"
            />
            <button type="submit" disabled={loading} className="btn-emerald">
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
