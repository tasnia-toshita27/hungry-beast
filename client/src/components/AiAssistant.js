'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Lock, Send, Sparkles, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import styles from './AiAssistant.module.css';

const ROLE_META = {
  customer: {
    title: 'Food Taste Concierge',
    scope: 'Customer scope · Menu, area & budget matcher',
    greeting:
      'Tell me what you are craving (e.g. "juicy burger under ৳400 near Banani" or "sweet dessert") and I will match live dishes from our menu.',
  },
  rider: {
    title: 'Rider Dispatch AI',
    scope: 'Rider scope · Nearby tasks & your deliveries',
    greeting:
      'Ask me to check available deliveries near any area or from a specific restaurant, or review your earnings and ratings.',
  },
  restaurant_owner: {
    title: 'Kitchen Growth Advisor',
    scope: 'Owner scope · Your restaurants only',
    greeting:
      'Ask for your sales summary, best-selling vs slow dishes, stock alerts, or ideas to attract more customers.',
  },
  admin: {
    title: 'Platform Intelligence AI',
    scope: 'Admin scope · Full system analytics',
    greeting:
      'Ask for an executive summary, top/non-selling dishes, restaurant & rider performance, or operational issues across HungryBeast.',
  },
};

function renderFormattedText(text) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <div key={i} style={{ marginBottom: line ? '4px' : '8px' }}>
        {parts.map((part, j) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={j}>{part.slice(2, -2)}</strong>
          ) : (
            <span key={j}>{part}</span>
          )
        )}
      </div>
    );
  });
}

export default function AiAssistant() {
  const { user } = useAuth();
  const role = user?.role || 'customer';
  const meta = ROLE_META[role] || ROLE_META.customer;

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [messages, setMessages] = useState([]);
  const scrollRef = useRef(null);

  // Reset conversation cleanly when user role changes (ensures zero cross-role leakage)
  useEffect(() => {
    setMessages([
      {
        id: 'welcome',
        sender: 'ai',
        text: meta.greeting,
        cards: [],
        metrics: [],
      },
    ]);
    api
      .get('/ai/suggestions')
      .then((res) => setSuggestions(res.suggestions || []))
      .catch(() => {});
  }, [role, meta.greeting]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function sendMessage(textOverride) {
    const text = (typeof textOverride === 'string' ? textOverride : input).trim();
    if (!text || loading) return;

    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text }]);
    setLoading(true);

    try {
      const res = await api.post('/ai/chat', { message: text });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'ai',
          text: res.reply,
          cards: res.cards || [],
          metrics: res.metrics || [],
        },
      ]);
      if (res.suggestions) setSuggestions(res.suggestions);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: 'ai',
          text: err.message || 'Unable to reach AI assistant right now.',
          cards: [],
          metrics: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={styles.fab}
        aria-label="Open AI Assistant"
      >
        <Sparkles size={16} />
        <span>Ask AI</span>
      </button>

      {open && (
        <div
          className={styles.drawerBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <aside className={styles.drawer} aria-label="Role-scoped AI Assistant">
            <div className={styles.header}>
              <div className={styles.titleGroup}>
                <span className={styles.iconBadge}>
                  <Sparkles size={17} />
                </span>
                <div>
                  <div className={styles.title}>{meta.title}</div>
                  <div className={styles.scopePill}>
                    <Lock size={11} />
                    <span>{meta.scope}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={styles.closeBtn}
                aria-label="Close AI Assistant"
              >
                <X size={16} />
              </button>
            </div>

            <div className={styles.messages} ref={scrollRef}>
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`${styles.bubble} ${
                    msg.sender === 'user' ? styles.userBubble : styles.aiBubble
                  }`}
                >
                  {msg.sender === 'user' ? msg.text : renderFormattedText(msg.text)}

                  {msg.metrics && msg.metrics.length > 0 && (
                    <div className={styles.metricRow}>
                      {msg.metrics.map((m) => (
                        <div key={m.label} className={styles.metricChip}>
                          <span>{m.label}</span>
                          <strong>{m.value}</strong>
                        </div>
                      ))}
                    </div>
                  )}

                  {msg.cards && msg.cards.length > 0 && (
                    <div className={styles.cardList}>
                      {msg.cards.map((card) => (
                        <Link
                          key={card.id}
                          href={card.href}
                          onClick={() => setOpen(false)}
                          className={styles.recCard}
                        >
                          {card.image && (
                            <img src={card.image} alt={card.title} className={styles.recImg} />
                          )}
                          <div className={styles.recInfo}>
                            <div className={styles.recTitle}>{card.title}</div>
                            <div className={styles.recSub}>{card.subtitle}</div>
                            <div className={styles.recSub} style={{ color: 'var(--accent)', fontWeight: 500 }}>
                              {card.meta}
                            </div>
                          </div>
                          <ArrowUpRight size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className={`${styles.bubble} ${styles.aiBubble}`}>
                  Analyzing live data...
                </div>
              )}
            </div>

            {suggestions.length > 0 && (
              <div className={styles.suggestions}>
                {suggestions.slice(0, 3).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className={styles.chip}
                    disabled={loading}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            <form
              className={styles.composer}
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask HungryBeast AI..."
                className="input"
                aria-label="Message AI Assistant"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="btn btn-primary btn-sm"
                aria-label="Send message"
              >
                <Send size={15} />
              </button>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
