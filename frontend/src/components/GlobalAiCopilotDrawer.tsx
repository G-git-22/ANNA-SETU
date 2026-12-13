import React, { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { API_BASE_URL, getAuthToken } from '../services/api';

interface GlobalAiCopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  currentPageTitle: string;
}

interface DrawerMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const QUICK_PROMPTS = [
  'Which commodities are approaching expiry?',
  'Which centres have critical shortages?',
  'Why did Centre B receive fewer resources?',
  'How can wastage be reduced?',
];

export const GlobalAiCopilotDrawer: React.FC<GlobalAiCopilotDrawerProps> = ({
  open,
  onClose,
  currentPageTitle,
}) => {
  const [messages, setMessages] = useState<DrawerMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Contextual Copilot ready on **${currentPageTitle}**. Ask about live inventory, FEFO expiry risk, allocations, or Relief Pulse transfers.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [convId, setConvId] = useState<number | null>(null);
  const [error, setError] = useState('');

  if (!open) return null;

  const ensureConversation = async (token: string): Promise<number> => {
    if (convId) return convId;
    const res = await fetch(`${API_BASE_URL}/ai/conversations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: `Copilot: ${currentPageTitle}` }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { id: number };
    setConvId(data.id);
    return data.id;
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || streaming) return;
    setError('');

    const token = getAuthToken();
    if (!token) {
      setError('Sign in first to stream live grounded responses from the ANNA-SETU backend.');
      return;
    }

    const userMsgId = `u-${Date.now()}`;
    const aiMsgId = `a-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', text: trimmed },
      { id: aiMsgId, role: 'assistant', text: '' },
    ]);
    setInput('');
    setStreaming(true);

    try {
      const cid = await ensureConversation(token);
      const res = await fetch(`${API_BASE_URL}/ai/conversations/${cid}/stream`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: `[Page: ${currentPageTitle}] ${trimmed}` }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Stream request failed (HTTP ${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          const parsed = JSON.parse(jsonStr) as {
            type: string;
            text?: string;
            assistant_message?: { content: string };
          };
          if (parsed.type === 'chunk' && parsed.text) {
            setMessages((prev) =>
              prev.map((m) => (m.id === aiMsgId ? { ...m, text: m.text + parsed.text } : m))
            );
          } else if (parsed.type === 'done' && parsed.assistant_message) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId ? { ...m, text: parsed.assistant_message!.content } : m
              )
            );
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Streaming failed.');
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#DFE5EC] bg-white shadow-2xl dark:border-[#304158] dark:bg-[#111C2E]"
      role="dialog"
      aria-label="Global AI Copilot"
    >
      <div className="flex items-center justify-between border-b border-[#DFE5EC] px-4 py-3 dark:border-[#304158]">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-[#087F5B] dark:text-[#42C99A]" />
          <div>
            <h2 className="text-sm font-semibold text-[#17243A] dark:text-[#F1F5F9]">
              ANNA-SETU AI Copilot
            </h2>
            <p className="text-[11px] text-[#526176] dark:text-[#94A3B8]">
              Context: {currentPageTitle}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Copilot"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1D2C43]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-[#E9EDF2] px-4 py-2.5 dark:border-[#26364C]">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => sendPrompt(qp)}
            disabled={streaming}
            className="inline-flex items-center gap-1 rounded-full bg-[#E5F5EE] px-2.5 py-1 text-[11px] font-medium text-[#087F5B] hover:opacity-90 dark:bg-[#183D35] dark:text-[#42C99A]"
          >
            <Sparkles className="h-3 w-3" />
            {qp}
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
              m.role === 'user'
                ? 'ml-8 bg-[#087F5B] text-white'
                : 'mr-6 border border-[#DFE5EC] bg-[#F7F9FC] text-[#17243A] dark:border-[#304158] dark:bg-[#17243A] dark:text-[#F1F5F9]'
            }`}
          >
            {m.text || (streaming ? 'Streaming...' : '')}
          </div>
        ))}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="flex items-center gap-2 border-t border-[#DFE5EC] p-3 dark:border-[#304158]"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Copilot about live data..."
          className="input-field flex-1 text-xs"
        />
        <button type="submit" disabled={streaming} className="btn-emerald px-3 py-2 text-xs">
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
};
