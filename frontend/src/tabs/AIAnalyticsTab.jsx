import { useState, useRef, useEffect } from 'react';
import { api } from '../api.js';
import { C } from '../components/ui.jsx';
import { annualExpense, annualIncome, calcContractorIncome, fmt } from '../utils.js';

const INSIGHT_CARDS = [
  { id: 'pain',     icon: '🩸', label: 'Pain Points',      color: C.red,    prompt: 'Identify my top 3-4 biggest financial pain points and money leaks. Be specific with dollar amounts from my data.' },
  { id: 'wins',     icon: '✂️', label: 'Quick Wins',       color: C.amber,  prompt: 'What are 3-5 specific things I can cut or reduce to save the most money per month? Give exact dollar savings.' },
  { id: 'score',    icon: '🏦', label: 'Health Score',     color: C.blue,   prompt: 'Give me a financial health score out of 100 with breakdown across: savings rate, income diversity, fixed vs variable costs, subscription load, debt indicators. Be honest.' },
  { id: 'forecast', icon: '🔮', label: 'Year Forecast',    color: C.purple, prompt: 'Forecast my financial position at year end. Highlight key cash flow events (quarterly fees, loan payoffs, seasonal spikes) month by month.' },
  { id: 'whatif',   icon: '⚡', label: 'What-If',          color: C.teal,   prompt: 'Run 3-4 what-if scenarios: what if I cut my top 2 discretionary categories by 30%, what if I eliminated all subscriptions, what if I got a 10% income raise. Show annual impact.' },
  { id: 'digest',   icon: '📋', label: 'Digest',           color: '#607d8b', prompt: 'Write a concise plain-English monthly financial digest — what\'s going well, what to watch, one key action for next month.' },
];

function renderInlineText(text) {
  const parts = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const [token] = match;
    const index = match.index ?? 0;

    if (index > lastIndex) {
      parts.push(text.slice(lastIndex, index));
    }

    if (token.startsWith('**')) {
      parts.push(<strong key={`${index}-strong`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`')) {
      parts.push(
        <code
          key={`${index}-code`}
          style={{
            background: C.bg,
            border: `1px solid ${C.border}`,
            borderRadius: 6,
            padding: '1px 5px',
            fontSize: '0.95em',
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    lastIndex = index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length ? parts : text;
}

function renderAssistantContent(content) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let paragraph = [];
  let list = null;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
    paragraph = [];
  };

  const flushList = () => {
    if (!list) return;
    blocks.push(list);
    list = null;
  };

  const ensureList = type => {
    if (!list || list.type !== type) {
      flushList();
      list = { type, items: [] };
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] });
      continue;
    }

    const ordered = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
    if (ordered) {
      flushParagraph();
      ensureList('ol');
      list.items.push({ number: ordered[1], text: ordered[2] });
      continue;
    }

    const unordered = trimmed.match(/^[-*•]\s+(.*)$/);
    if (unordered) {
      flushParagraph();
      ensureList('ul');
      list.items.push({ text: unordered[1] });
      continue;
    }

    paragraph.push(trimmed);
  }

  flushParagraph();
  flushList();

  return blocks.map((block, index) => {
    if (block.type === 'heading') {
      const sizeMap = {
        1: { fontSize: 18, marginTop: index === 0 ? 0 : 8 },
        2: { fontSize: 16, marginTop: index === 0 ? 0 : 8 },
        3: { fontSize: 14, marginTop: index === 0 ? 0 : 8 },
      };
      const headingStyle = sizeMap[block.level] || sizeMap[3];
      return (
        <div
          key={`heading-${index}`}
          style={{
            ...headingStyle,
            fontWeight: 800,
            color: C.text,
            lineHeight: 1.35,
            marginBottom: 6,
          }}
        >
          {renderInlineText(block.text)}
        </div>
      );
    }

    if (block.type === 'paragraph') {
      return (
        <p key={`para-${index}`} style={{ margin: '0 0 8px', lineHeight: 1.65 }}>
          {renderInlineText(block.text)}
        </p>
      );
    }

    if (block.type === 'ol' || block.type === 'ul') {
      const Tag = block.type;
      return (
        <Tag
          key={`${block.type}-${index}`}
          style={{
            margin: '0 0 10px',
            paddingLeft: block.type === 'ol' ? 20 : 18,
          }}
        >
          {block.items.map((item, itemIndex) => (
            <li key={item.number || itemIndex} style={{ marginBottom: 6, lineHeight: 1.6 }}>
              {renderInlineText(item.text)}
            </li>
          ))}
        </Tag>
      );
    }

    return null;
  });
}

function buildSystemPrompt(year, expenses, income, categories) {
  const catMap = Object.fromEntries(categories.map(c => [c.id, c]));
  const yearExp = expenses.filter(e => e.year === year);
  const yearInc = income.filter(i => i.year === year);

  const totalIncome   = yearInc.reduce((s, i) => s + annualIncome(i, year), 0);
  const totalExpenses = yearExp.reduce((s, e) => s + annualExpense(e, year), 0);
  const netSavings    = totalIncome - totalExpenses;
  const savingsRate   = totalIncome > 0 ? (netSavings / totalIncome * 100).toFixed(1) : 0;

  const now = new Date();
  const currentMonth = now.toLocaleString('en-AU', { month: 'long' });
  const monthsElapsed = now.getMonth() + 1; // 1-indexed
  const monthsRemaining = 12 - monthsElapsed;
  const ytdIncome   = totalIncome * (monthsElapsed / 12);
  const ytdExpenses = totalExpenses * (monthsElapsed / 12);

  const expenseList = yearExp
    .sort((a, b) => annualExpense(b, year) - annualExpense(a, year))
    .map(e => {
      const ann = annualExpense(e, year);
      return `  - ${e.name} [${catMap[e.categoryId]?.name || 'Other'}]: ${fmt(ann)}/yr | ${fmt(ann/12)}/mo | ${e.frequency} @ ${fmt(e.amount)}${e.startDate ? ` from ${e.startDate}` : ''}${e.endDate ? ` to ${e.endDate}` : ''}${e.comment ? ` (${e.comment})` : ''}`;
    }).join('\n');

  const incomeList = yearInc.map(i => {
    const ann = annualIncome(i, year);
    let detail = '';
    if (i.isContractor) {
      const { billableDays, totalWorkingDays, leaveDeduction } = calcContractorIncome(
        i.dailyRate, i.unpaidLeaveWeeks || 4, year, i.startDate, i.endDate
      );
      detail = ` | CONTRACTOR: ${fmt(i.dailyRate)}/day × ${billableDays} billable days (${totalWorkingDays} working days − ${leaveDeduction} unpaid leave days)`;
    } else {
      detail = ` | ${i.frequency} @ ${fmt(i.amount)}`;
    }
    return `  - ${i.name} [${i.incomeType}]: ${fmt(ann)}/yr | ${fmt(ann/12)}/mo${detail}${i.comment ? ` (${i.comment})` : ''}`;
  }).join('\n');

  return `You are a sharp, direct personal finance advisor. You have the user's complete ${year} financial data.

TODAY: ${currentMonth} ${year} — Month ${monthsElapsed} of 12. ${monthsRemaining} months remaining this year.

ANNUAL SUMMARY ${year}:
  Total Income:   ${fmt(totalIncome)}/yr  (${fmt(totalIncome/12)}/mo avg)
  Total Expenses: ${fmt(totalExpenses)}/yr (${fmt(totalExpenses/12)}/mo avg)
  Net Savings:    ${fmt(netSavings)}/yr   (${fmt(netSavings/12)}/mo avg)
  Savings Rate:   ${savingsRate}%
  YTD est. saved: ${fmt(ytdIncome - ytdExpenses)} (through ${currentMonth})

LOCATION: Melbourne, VIC, Australia. Amounts in AUD.

INCOME SOURCES (sorted by value):
${incomeList || '  (none entered yet)'}

EXPENSES (sorted by annual cost, highest first):
${expenseList || '  (none entered yet)'}

YOUR RULES:
- Be specific. Reference actual dollar amounts and item names from the data.
- Be concise and direct. Use bullet points. No padding or filler.
- Format answers in markdown with short headings, bullets, and bold labels where helpful.
- Australian context: VIC public holidays, AUD, Australian cost of living norms.
- Flag items with end dates that affect cash flow (e.g. loan payoff months).
- If data is sparse, work with what you have and note what's missing.
- Keep responses under 350 words unless the user explicitly asks for more detail.
- Savings rate benchmark: <10% needs attention, 10-20% okay, 20%+ good, 30%+ excellent.`;
}

export default function AIAnalyticsTab({ year, categories, expenses, income, hasApiKey, onNeedSettings }) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: `Hey! I'm your AI finance advisor. I have your full ${year} financial picture loaded.\n\nTap a card for instant analysis, or ask me anything about your finances.` }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeCard, setActiveCard] = useState(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const systemPrompt = buildSystemPrompt(year, expenses, income, categories);

  async function sendMessage(userContent) {
    if (!userContent.trim()) return;
    if (!hasApiKey) {
      onNeedSettings();
      return;
    }
    const newMessages = [...messages, { role: 'user', content: userContent }];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      // Only send last 10 messages to keep context lean
      const contextMessages = newMessages.slice(-10).map(m => ({ role: m.role, content: m.content }));
      const data = await api.chat(contextMessages, systemPrompt);
      const reply = data.choices?.[0]?.message?.content || 'Sorry, I got an empty response.';
      setMessages(prev => [...prev, { role: 'assistant', content: reply }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${e.message}` }]);
    } finally {
      setLoading(false);
    }
  }

  function handleCardTap(card) {
    setActiveCard(card.id);
    sendMessage(card.prompt);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100dvh - 120px)' }}>
      {/* No API key banner */}
      {!hasApiKey && (
        <div style={{ margin: '12px 16px 0', background: C.amberL, border: `1px solid ${C.amber}40`, borderRadius: 12, padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.amber, marginBottom: 2 }}>⚠️ OpenAI key not set</div>
            <div style={{ fontSize: 11, color: C.amber }}>Add your key in Settings to enable AI.</div>
          </div>
          <button onClick={onNeedSettings} style={{ background: C.amber, border: 'none', borderRadius: 10, color: '#fff', fontWeight: 700, padding: '8px 14px', cursor: 'pointer', fontSize: 12, flexShrink: 0 }}>
            Settings ⚙️
          </button>
        </div>
      )}

      {/* Insight cards */}
      <div style={{ padding: '12px 16px 0', flexShrink: 0 }}>
        <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 10 }}>Quick Insights</div>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8, scrollbarWidth: 'none' }}>
          {INSIGHT_CARDS.map(card => (
            <button key={card.id} onClick={() => handleCardTap(card)} disabled={loading}
              style={{
                flexShrink: 0, width: 110, background: activeCard === card.id ? card.color + '15' : '#fff',
                border: `1.5px solid ${activeCard === card.id ? card.color : C.border}`,
                borderRadius: 14, padding: '12px 10px', cursor: 'pointer', textAlign: 'left',
                transition: 'all 0.2s', opacity: loading ? 0.6 : 1,
              }}>
              <div style={{ fontSize: 20, marginBottom: 5 }}>{card.icon}</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: activeCard === card.id ? card.color : C.text, marginBottom: 3, lineHeight: 1.2 }}>{card.label}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Chat messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {messages.map((msg, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start', gap: 8 }}>
            {msg.role === 'assistant' && (
              <div style={{
                width: 30, height: 30, borderRadius: '50%', flexShrink: 0, marginTop: 2,
                background: 'linear-gradient(135deg, #1a73e8, #7b1fa2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14,
              }}>🤖</div>
            )}
            <div style={{
              maxWidth: '80%', padding: '11px 14px',
              borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '4px 18px 18px 18px',
              background: msg.role === 'user' ? C.blue : '#fff',
              border: msg.role === 'user' ? 'none' : `1px solid ${C.border}`,
              color: msg.role === 'user' ? '#fff' : C.text,
              fontSize: 13, lineHeight: 1.6,
              boxShadow: msg.role === 'assistant' ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
              whiteSpace: 'normal', wordBreak: 'break-word',
            }}>
              {msg.role === 'assistant' ? renderAssistantContent(msg.content) : msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'linear-gradient(135deg, #1a73e8, #7b1fa2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}>🤖</div>
            <div style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: '4px 18px 18px 18px', padding: '14px 16px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                {[0, 1, 2].map(i => (
                  <div key={i} style={{
                    width: 7, height: 7, borderRadius: '50%', background: C.blue,
                    animation: 'bounce 1.2s ease infinite',
                    animationDelay: `${i * 0.2}s`,
                  }} />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{ padding: '8px 16px 16px', borderTop: `1px solid ${C.border}`, background: '#fff', flexShrink: 0 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
            placeholder={hasApiKey ? 'Ask about your finances…' : 'Set API key in ⚙️ Settings first'}
            disabled={loading || !hasApiKey}
            style={{
              flex: 1, background: C.bg, border: `1.5px solid ${C.border}`, borderRadius: 24,
              color: C.text, padding: '12px 16px', fontSize: 14,
              outline: 'none', fontFamily: 'inherit',
              opacity: !hasApiKey ? 0.6 : 1,
            }}
            onFocus={e => e.target.style.borderColor = C.blue}
            onBlur={e => e.target.style.borderColor = C.border}
          />
          <button onClick={() => sendMessage(input)} disabled={loading || !input.trim() || !hasApiKey}
            style={{
              background: C.blue, border: 'none', borderRadius: '50%', width: 46, height: 46,
              color: '#fff', cursor: 'pointer', fontSize: 18, flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: (loading || !input.trim() || !hasApiKey) ? 0.4 : 1,
              transition: 'opacity 0.15s',
            }}>↑</button>
        </div>
        <div style={{ fontSize: 10, color: C.muted, textAlign: 'center', marginTop: 6 }}>
          AI has access to your full {year} financial data
        </div>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-6px); }
        }
      `}</style>
    </div>
  );
}
