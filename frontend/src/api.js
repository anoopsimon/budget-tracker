const BASE = '/api';

async function req(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE}${path}`, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

export const api = {
  getStore:          ()        => req('GET',    '/store'),
  getCategories:     ()        => req('GET',    '/categories'),
  addCategory:       (c)       => req('POST',   '/categories', c),
  updateCategory:    (id, c)   => req('PUT',    `/categories/${id}`, c),
  deleteCategory:    (id)      => req('DELETE', `/categories/${id}`),
  getExpenses:       ()        => req('GET',    '/expenses'),
  addExpense:        (e)       => req('POST',   '/expenses', e),
  updateExpense:     (id, e)   => req('PUT',    `/expenses/${id}`, e),
  deleteExpense:     (id)      => req('DELETE', `/expenses/${id}`),
  getIncome:         ()        => req('GET',    '/income'),
  addIncome:         (i)       => req('POST',   '/income', i),
  updateIncome:      (id, i)   => req('PUT',    `/income/${id}`, i),
  deleteIncome:      (id)      => req('DELETE', `/income/${id}`),
  getSettings:       ()        => req('GET',    '/settings'),
  saveSettings:      (s)       => req('POST',   '/settings', s),

  // AI proxy — sends messages array, model spec to backend which injects key
  chat: (messages, systemPrompt, options = {}) => req('POST', '/ai', {
    model: 'gpt-4o-mini',
    max_tokens: 1200,
    ...options,
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages,
    ],
  }),
};
