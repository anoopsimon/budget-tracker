import { useState, useRef, useEffect } from 'react';
import { api } from '../api.js';
import { C, Field, Input, Select, PrimaryBtn, FREQUENCIES, INCOME_TYPES } from '../components/ui.jsx';
import { annualExpense, annualIncome, calcContractorIncome, fmt } from '../utils.js';

const INSIGHT_CARDS = [
  { id: 'pain',     icon: '🩸', label: 'Pain Points',      color: C.red,    prompt: 'Identify my top 3-4 biggest financial pain points and money leaks. Be specific with dollar amounts from my data.' },
  { id: 'wins',     icon: '✂️', label: 'Quick Wins',       color: C.amber,  prompt: 'What are 3-5 specific things I can cut or reduce to save the most money per month? Give exact dollar savings.' },
  { id: 'score',    icon: '🏦', label: 'Health Score',     color: C.blue,   prompt: 'Give me a financial health score out of 100 with breakdown across: savings rate, income diversity, fixed vs variable costs, subscription load, debt indicators. Be honest.' },
  { id: 'forecast', icon: '🔮', label: 'Year Forecast',    color: C.purple, prompt: 'Forecast my financial position at year end. Highlight key cash flow events (quarterly fees, loan payoffs, seasonal spikes) month by month.' },
  { id: 'whatif',   icon: '⚡', label: 'What-If',          color: C.teal,   prompt: 'Run 3-4 what-if scenarios: what if I cut my top 2 discretionary categories by 30%, what if I eliminated all subscriptions, what if I got a 10% income raise. Show annual impact.' },
  { id: 'digest',   icon: '📋', label: 'Digest',           color: '#607d8b', prompt: 'Write a concise plain-English monthly financial digest — what\'s going well, what to watch, one key action for next month.' },
];

function normalizeText(value) {
  return String(value ?? '').trim();
}

function normalizeCategoryName(name) {
  return normalizeText(name).toLowerCase();
}

function parseBool(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lowered = value.trim().toLowerCase();
    if (['true', 'yes', '1', 'y'].includes(lowered)) return true;
    if (['false', 'no', '0', 'n', ''].includes(lowered)) return false;
  }
  return Boolean(value);
}

function stripJsonFence(text) {
  const trimmed = normalizeText(text);
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1] : trimmed;
}

function safeParseJson(text) {
  try {
    return JSON.parse(stripJsonFence(text));
  } catch {
    return null;
  }
}

function shouldCaptureIntent(text) {
  const value = normalizeText(text).toLowerCase();
  if (!value) return false;

  const hasMoneyOrTiming = /(\$\s*\d|aud\s*\d|\d+\s*(?:per|a)\s*(?:day|week|month|fortnight|quarter|year)|\b(?:daily|weekly|fortnightly|monthly|quarterly|yearly|one-off)\b|\bstarting\b|\bfrom\b)/i.test(value);
  const captureVerb = /\b(add|create|log|record|enter|set up|track)\b/i.test(value);
  const financeWord = /\b(expense|income|salary|wage|subscription|rent|bill|invoice|payment|paid|pay|earned|earn|receive|received|cost|charge)\b/i.test(value);

  return (captureVerb && (financeWord || hasMoneyOrTiming)) || (financeWord && hasMoneyOrTiming);
}

function buildCapturePrompt(year, categories) {
  const categoryNames = categories.map(c => c.name).filter(Boolean).join(', ');

  return `You are a strict transaction parser for a personal finance app.
Return ONLY valid JSON, no markdown, no commentary, no code fences.

Your job:
- Convert the user's message into a single draft expense or income.
- If the user is clearly trying to add a transaction, always return a draft even if some fields are missing.
- If the message is not about adding an expense or income, return {"action":"ignore"}.

Current year: ${year}
Known categories: ${categoryNames || '(none)'}

Return this JSON shape:
{
  "action": "create_expense" | "create_income" | "ignore",
  "summary": "short confirmation sentence",
  "confidence": 0.0,
  "missingFields": ["amount", "categoryName"],
  "draft": {
    "name": "",
    "amount": "",
    "frequency": "monthly",
    "startDate": "",
    "endDate": "",
    "comment": "",
    "categoryName": "",
    "incomeType": "Salary",
    "isContractor": false,
    "dailyRate": "",
    "unpaidLeaveWeeks": 4
  }
}

Rules:
- For expenses, set categoryName to the best human label. Use an existing category name when it fits, or suggest a new one if needed.
- For income, choose incomeType from: ${INCOME_TYPES.join(', ')}.
- If the user says "starting this year" or similar, use a start date in ${year} when it is helpful. Leave dates blank if unknown.
- Use frequency from: ${FREQUENCIES.join(', ')}.
- Keep amounts as plain numbers or numeric strings, without currency symbols.
- If the user is talking about a contractor income, set isContractor true and put the daily rate in dailyRate.`;
}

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

function normalizeCaptureResult(raw, year) {
  const payload = raw && typeof raw === 'object' ? raw : {};
  const draft = payload.draft && typeof payload.draft === 'object' ? payload.draft : {};

  return {
    action: payload.action === 'create_income' ? 'create_income' : payload.action === 'create_expense' ? 'create_expense' : 'ignore',
    summary: normalizeText(payload.summary),
    confidence: typeof payload.confidence === 'number' ? payload.confidence : Number(payload.confidence) || 0,
    missingFields: Array.isArray(payload.missingFields) ? payload.missingFields.filter(Boolean).map(String) : [],
    draft: {
      name: normalizeText(draft.name),
      amount: normalizeText(draft.amount),
      frequency: normalizeText(draft.frequency) || 'monthly',
      startDate: normalizeText(draft.startDate),
      endDate: normalizeText(draft.endDate),
      comment: normalizeText(draft.comment),
      categoryName: normalizeText(draft.categoryName),
      incomeType: normalizeText(draft.incomeType) || 'Salary',
      isContractor: parseBool(draft.isContractor),
      dailyRate: normalizeText(draft.dailyRate),
      unpaidLeaveWeeks: Number.isFinite(Number(draft.unpaidLeaveWeeks)) ? Number(draft.unpaidLeaveWeeks) : 4,
      year,
    },
  };
}

function captureFieldLabel(action) {
  return action === 'create_income' ? 'Income' : 'Expense';
}

function CaptureReviewPanel({ capture, categories, onChange, onConfirm, onCancel, saving }) {
  if (!capture) return null;

  const isIncome = capture.action === 'create_income';
  const d = capture.draft;
  const confidence = Math.round((capture.confidence || 0) * 100);

  return (
    <div style={{
      margin: '0 16px 12px',
      background: '#fff',
      border: `1px solid ${C.border}`,
      borderRadius: 18,
      boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
      padding: 14,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: C.text, marginBottom: 3 }}>Review capture</div>
          <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>
            The AI drafted a {isIncome ? 'income' : 'expense'} from your message. Edit anything before saving.
          </div>
        </div>
        <button
          onClick={onCancel}
          style={{
            background: C.bg,
            border: `1px solid ${C.border}`,
            borderRadius: 10,
            color: C.sub,
            cursor: 'pointer',
            width: 32,
            height: 32,
            flexShrink: 0,
          }}
        >
          ✕
        </button>
      </div>

      <div style={{ fontSize: 11, color: C.muted, marginBottom: 12, lineHeight: 1.5 }}>
        Confidence {confidence}%{capture.missingFields?.length ? ` • Missing: ${capture.missingFields.join(', ')}` : ''}
      </div>

      <Field label="Action">
        <Select value={capture.action} onChange={e => onChange('action', e.target.value)}>
          <option value="create_expense">Expense</option>
          <option value="create_income">Income</option>
        </Select>
      </Field>

      <Field label={isIncome ? 'Income source' : 'Expense name'}>
        <Input
          value={d.name}
          onChange={e => onChange('name', e.target.value)}
          placeholder={isIncome ? 'e.g. Anoop Salary' : 'e.g. Netflix'}
        />
      </Field>

      {isIncome ? (
        <>
          <Field label="Income type">
            <Select value={d.incomeType} onChange={e => onChange('incomeType', e.target.value)}>
              {INCOME_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
            </Select>
          </Field>

          {d.incomeType === 'Contractor' ? (
            <>
              <Field label="Daily rate">
                <Input type="number" value={d.dailyRate} onChange={e => onChange('dailyRate', e.target.value)} placeholder="700" min="0" step="1" />
              </Field>
              <Field label="Unpaid leave weeks">
                <Select value={d.unpaidLeaveWeeks} onChange={e => onChange('unpaidLeaveWeeks', parseInt(e.target.value))}>
                  {[0, 1, 2, 3, 4, 5, 6, 8, 10, 12].map(w => (
                    <option key={w} value={w}>{w} week{w === 1 ? '' : 's'}</option>
                  ))}
                </Select>
              </Field>
            </>
          ) : (
            <>
              <Field label="Amount">
                <Input type="number" value={d.amount} onChange={e => onChange('amount', e.target.value)} placeholder="0.00" min="0" step="0.01" />
              </Field>
              <Field label="Frequency">
                <Select value={d.frequency} onChange={e => onChange('frequency', e.target.value)}>
                  {FREQUENCIES.map(freq => <option key={freq} value={freq}>{freq}</option>)}
                </Select>
              </Field>
            </>
          )}
        </>
      ) : (
        <>
          <Field label="Amount">
            <Input type="number" value={d.amount} onChange={e => onChange('amount', e.target.value)} placeholder="0.00" min="0" step="0.01" />
          </Field>
          <Field label="Frequency">
            <Select value={d.frequency} onChange={e => onChange('frequency', e.target.value)}>
              {FREQUENCIES.map(freq => <option key={freq} value={freq}>{freq}</option>)}
            </Select>
          </Field>
          <Field label="Category" hint="Existing category will be reused. New category will be created if needed.">
            <Input
              value={d.categoryName}
              onChange={e => onChange('categoryName', e.target.value)}
              placeholder={categories.length ? categories.map(c => c.name).slice(0, 3).join(', ') : 'Subscriptions'}
            />
          </Field>
        </>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Start date">
          <Input type="date" value={d.startDate} onChange={e => onChange('startDate', e.target.value)} />
        </Field>
        <Field label="End date">
          <Input type="date" value={d.endDate} onChange={e => onChange('endDate', e.target.value)} />
        </Field>
      </div>

      <Field label="Comment">
        <Input value={d.comment} onChange={e => onChange('comment', e.target.value)} placeholder="Optional note" />
      </Field>

      {d.categoryName && !isIncome && (
        <div style={{ fontSize: 11, color: C.muted, marginBottom: 12, lineHeight: 1.5 }}>
          Category <strong>{d.categoryName}</strong> will be reused if it exists, otherwise it will be created.
        </div>
      )}

      <PrimaryBtn onClick={onConfirm} disabled={saving} style={{ background: isIncome ? C.green : C.blue }}>
        {saving ? 'Saving…' : `Create ${isIncome ? 'Income' : 'Expense'}`}
      </PrimaryBtn>
    </div>
  );
}

export default function AIAnalyticsTab({
  year,
  categories,
  setCategories,
  expenses,
  setExpenses,
  income,
  setIncome,
  hasApiKey,
  onNeedSettings,
}) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: `Hey! I'm your AI finance advisor. I have your full ${year} financial picture loaded.\n\nTap a card for instant analysis, ask a question, or switch to Capture to add an expense or income.` }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeCard, setActiveCard] = useState(null);
  const [mode, setMode] = useState('chat');
  const [pendingCapture, setPendingCapture] = useState(null);
  const [savingCapture, setSavingCapture] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, pendingCapture]);

  const systemPrompt = buildSystemPrompt(year, expenses, income, categories);

  async function sendAnalyticsMessage(contextMessages) {
    const data = await api.chat(contextMessages, systemPrompt);
    return data.choices?.[0]?.message?.content || 'Sorry, I got an empty response.';
  }

  async function requestCaptureDraft(userContent) {
    const data = await api.chat(
      [{ role: 'user', content: `Capture this transaction request:\n${userContent}` }],
      buildCapturePrompt(year, categories),
      {
        max_tokens: 900,
        response_format: { type: 'json_object' },
      }
    );

    const raw = data.choices?.[0]?.message?.content || '';
    const parsed = safeParseJson(raw);
    if (!parsed) return null;

    const normalized = normalizeCaptureResult(parsed, year);
    return normalized.action === 'ignore' ? null : normalized;
  }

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
      const captureRequested = mode === 'capture' || shouldCaptureIntent(userContent);

      if (captureRequested) {
        const draft = await requestCaptureDraft(userContent);
        if (draft) {
          setPendingCapture(draft);
          setMessages(prev => [...prev, {
            role: 'assistant',
            content: draft.summary || `I drafted a ${captureFieldLabel(draft.action).toLowerCase()} for review below.`,
          }]);
          return;
        }

        if (mode === 'capture') {
          setMessages(prev => [...prev, {
            role: 'assistant',
            content: 'I could not confidently map that to a transaction. Try including a name, amount, frequency, and category.',
          }]);
          return;
        }
      }

      // Only send last 10 messages to keep context lean
      const contextMessages = newMessages.slice(-10).map(m => ({ role: m.role, content: m.content }));
      const reply = await sendAnalyticsMessage(contextMessages);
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

  function updateCaptureDraft(field, value) {
    setPendingCapture(prev => {
      if (!prev) return prev;
      if (field === 'action') {
        return { ...prev, action: value };
      }
      return { ...prev, draft: { ...prev.draft, [field]: value } };
    });
  }

  async function confirmCapture() {
    if (!pendingCapture) return;
    setSavingCapture(true);
    try {
      if (pendingCapture.action === 'create_expense') {
        const name = normalizeText(pendingCapture.draft.name);
        const amount = Number(pendingCapture.draft.amount);
        if (!name) throw new Error('Expense name is required.');
        if (!Number.isFinite(amount) || amount <= 0) throw new Error('Expense amount is required.');

        const categoryName = normalizeText(pendingCapture.draft.categoryName) || 'Other';
        const existing = categories.find(c => normalizeCategoryName(c.name) === normalizeCategoryName(categoryName));
        let categoryId = existing?.id;

        if (!categoryId) {
          const createdCategory = await api.addCategory({ name: categoryName, color: C.blue });
          setCategories(prev => [...prev, createdCategory]);
          categoryId = createdCategory.id;
        }

        const createdExpense = await api.addExpense({
          year,
          name,
          categoryId,
          amount,
          frequency: pendingCapture.draft.frequency || 'monthly',
          startDate: pendingCapture.draft.startDate,
          endDate: pendingCapture.draft.endDate,
          comment: pendingCapture.draft.comment,
        });
        setExpenses(prev => [...prev, createdExpense]);
        setPendingCapture(null);
        setMode('chat');
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: `Added expense **${name}** for ${fmt(amount)} per ${pendingCapture.draft.frequency || 'monthly'} in category **${categoryName}**.`,
        }]);
        return;
      }

      if (pendingCapture.action === 'create_income') {
        const name = normalizeText(pendingCapture.draft.name);
        const incomeType = normalizeText(pendingCapture.draft.incomeType) || 'Salary';
        const isContractor = incomeType === 'Contractor' || Boolean(pendingCapture.draft.isContractor);
        const amount = Number(pendingCapture.draft.amount);
        const dailyRate = Number(pendingCapture.draft.dailyRate);

        if (!name) throw new Error('Income name is required.');
        if (isContractor) {
          if (!Number.isFinite(dailyRate) || dailyRate <= 0) throw new Error('Contractor daily rate is required.');
        } else if (!Number.isFinite(amount) || amount <= 0) {
          throw new Error('Income amount is required.');
        }

        const createdIncome = await api.addIncome({
          year,
          name,
          incomeType,
          amount: Number.isFinite(amount) ? amount : 0,
          frequency: pendingCapture.draft.frequency || 'monthly',
          startDate: pendingCapture.draft.startDate,
          endDate: pendingCapture.draft.endDate,
          comment: pendingCapture.draft.comment,
          isContractor,
          dailyRate: Number.isFinite(dailyRate) ? dailyRate : 0,
          unpaidLeaveWeeks: pendingCapture.draft.unpaidLeaveWeeks || 4,
        });
        setIncome(prev => [...prev, createdIncome]);
        setPendingCapture(null);
        setMode('chat');
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: `Added income **${name}** as **${incomeType}**.`,
        }]);
        return;
      }

      throw new Error('Unsupported capture type.');
    } catch (e) {
      setMessages(prev => [...prev, { role: 'assistant', content: `Error saving capture: ${e.message}` }]);
    } finally {
      setSavingCapture(false);
    }
  }

  function cancelCapture() {
    setPendingCapture(null);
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

      <div style={{ padding: '0 16px 8px', display: 'flex', gap: 8, flexShrink: 0 }}>
        <button
          onClick={() => setMode('chat')}
          style={{
            flex: 1,
            background: mode === 'chat' ? C.blueL : '#fff',
            border: `1.5px solid ${mode === 'chat' ? C.blue : C.border}`,
            borderRadius: 14,
            color: mode === 'chat' ? C.blue : C.sub,
            padding: '10px 12px',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Ask AI
        </button>
        <button
          onClick={() => setMode('capture')}
          style={{
            flex: 1,
            background: mode === 'capture' ? C.greenL : '#fff',
            border: `1.5px solid ${mode === 'capture' ? C.green : C.border}`,
            borderRadius: 14,
            color: mode === 'capture' ? C.green : C.sub,
            padding: '10px 12px',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Add expense / income
        </button>
      </div>

      <CaptureReviewPanel
        capture={pendingCapture}
        categories={categories}
        onChange={updateCaptureDraft}
        onConfirm={confirmCapture}
        onCancel={cancelCapture}
        saving={savingCapture}
      />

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
            placeholder={hasApiKey
              ? (mode === 'capture' ? 'Describe an expense or income to add…' : 'Ask about your finances…')
              : 'Set API key in ⚙️ Settings first'}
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
              background: mode === 'capture' ? C.green : C.blue,
              border: 'none', borderRadius: '50%', width: 46, height: 46,
              color: '#fff', cursor: 'pointer', fontSize: 18, flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: (loading || !input.trim() || !hasApiKey) ? 0.4 : 1,
              transition: 'opacity 0.15s',
            }}>↑</button>
        </div>
        <div style={{ fontSize: 10, color: C.muted, textAlign: 'center', marginTop: 6, lineHeight: 1.4 }}>
          {mode === 'capture'
            ? 'Capture mode parses your text into a draft expense or income, then asks for confirmation.'
            : `AI has access to your full ${year} financial data`}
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
