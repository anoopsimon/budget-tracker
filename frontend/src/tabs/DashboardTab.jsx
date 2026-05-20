import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, LineChart, Line, Legend,
} from 'recharts';
import { Card, SectionTitle, StatCard, ChartTip, C } from '../components/ui.jsx';
import { annualExpense, annualIncome, monthlyBreakdown, fmt } from '../utils.js';

export default function DashboardTab({ year, categories, expenses, income }) {
  const yearExp = expenses.filter(e => e.year === year);
  const yearInc = income.filter(i => i.year === year);

  const totalIncome   = yearInc.reduce((s, i) => s + annualIncome(i, year), 0);
  const totalExpenses = yearExp.reduce((s, e) => s + annualExpense(e, year), 0);
  const netSavings    = totalIncome - totalExpenses;
  const monthlySavings = netSavings / 12;
  const savingsRate   = totalIncome > 0 ? (netSavings / totalIncome * 100) : 0;

  const catMap = Object.fromEntries(categories.map(c => [c.id, c]));

  // Category breakdown
  const catData = categories.map(c => ({
    name: c.name, color: c.color,
    value: Math.round(yearExp.filter(e => e.categoryId === c.id).reduce((s, e) => s + annualExpense(e, year), 0)),
  })).filter(d => d.value > 0).sort((a, b) => b.value - a.value);

  // Top expenses
  const topExp = [...yearExp].sort((a, b) => annualExpense(b, year) - annualExpense(a, year)).slice(0, 8);

  // Monthly breakdown
  const monthly = monthlyBreakdown(yearExp, yearInc, year);

  // Income sources
  const incomeByType = {};
  for (const i of yearInc) {
    const type = i.incomeType || 'Other';
    incomeByType[type] = (incomeByType[type] || 0) + annualIncome(i, year);
  }
  const incomeData = Object.entries(incomeByType).map(([name, value]) => ({ name, value: Math.round(value) }));

  // Subscriptions
  const subs = yearExp.filter(e => e.categoryId === 'subscriptions');
  const subMonthly = subs.reduce((s, e) => s + annualExpense(e, year) / 12, 0);

  const savingsColor = netSavings >= 0 ? C.green : C.red;

  if (yearExp.length === 0 && yearInc.length === 0) {
    return (
      <div style={{ padding: '40px 16px', textAlign: 'center', color: C.muted }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>📊</div>
        <div style={{ fontSize: 16, fontWeight: 700, color: C.sub, marginBottom: 8 }}>No data for {year}</div>
        <div style={{ fontSize: 13 }}>Add expenses and income to see your dashboard.</div>
      </div>
    );
  }

  return (
    <div style={{ padding: '16px 16px 100px' }}>
      {/* Key metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
        <StatCard label="Net Savings" value={fmt(netSavings)} sub={`${fmt(monthlySavings)}/month`} color={savingsColor} icon={netSavings >= 0 ? '💚' : '🔴'} />
        <StatCard label="Savings Rate" value={`${savingsRate.toFixed(1)}%`} sub="of total income" color={savingsRate >= 20 ? C.green : savingsRate >= 10 ? C.amber : C.red} icon="📈" />
        <StatCard label="Total Income" value={fmt(totalIncome)} sub={`${fmt(totalIncome/12)}/mo`} color={C.green} icon="💰" />
        <StatCard label="Total Expenses" value={fmt(totalExpenses)} sub={`${fmt(totalExpenses/12)}/mo`} color={C.red} icon="💸" />
      </div>

      {/* Savings rate bar */}
      <Card style={{ marginBottom: 14, padding: '14px 16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <SectionTitle>Savings Rate</SectionTitle>
          <span style={{ fontFamily: "'Google Sans Mono', monospace", fontWeight: 800, color: savingsColor, fontSize: 18 }}>
            {savingsRate.toFixed(1)}%
          </span>
        </div>
        <div style={{ height: 10, background: C.border, borderRadius: 6, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, savingsRate))}%`, background: savingsRate >= 20 ? C.green : savingsRate >= 10 ? C.amber : C.red, borderRadius: 6, transition: 'width 0.8s ease' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 11, color: C.muted }}>
          <span>Target: 20%+</span>
          <span style={{ color: savingsRate >= 20 ? C.green : C.amber }}>{savingsRate >= 20 ? '✓ On track' : savingsRate >= 10 ? '⚠ Below target' : '✗ Needs attention'}</span>
        </div>
      </Card>

      {/* Monthly income vs expense */}
      <Card style={{ marginBottom: 14 }}>
        <SectionTitle>Monthly Income vs Expenses</SectionTitle>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={monthly} barSize={10} barGap={2} margin={{ left: -20 }}>
            <XAxis dataKey="label" tick={{ fill: C.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis hide />
            <Tooltip content={<ChartTip />} />
            <Bar dataKey="income" fill={C.green} radius={[4, 4, 0, 0]} name="Income" />
            <Bar dataKey="expense" fill={C.red} radius={[4, 4, 0, 0]} name="Expense" />
          </BarChart>
        </ResponsiveContainer>
        <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 8 }}>
          <span style={{ fontSize: 11, color: C.green, fontWeight: 600 }}>● Income</span>
          <span style={{ fontSize: 11, color: C.red, fontWeight: 600 }}>● Expense</span>
        </div>
      </Card>

      {/* Monthly savings trend */}
      <Card style={{ marginBottom: 14 }}>
        <SectionTitle>Monthly Savings Trend</SectionTitle>
        <ResponsiveContainer width="100%" height={140}>
          <LineChart data={monthly} margin={{ left: -20 }}>
            <XAxis dataKey="label" tick={{ fill: C.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis hide />
            <Tooltip content={<ChartTip />} />
            <Line dataKey="savings" stroke={C.blue} strokeWidth={2.5} dot={{ r: 3, fill: C.blue }} name="Savings" />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      {/* Spend by category donut */}
      {catData.length > 0 && (
        <Card style={{ marginBottom: 14 }}>
          <SectionTitle>Spend by Category</SectionTitle>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <ResponsiveContainer width="50%" height={170}>
              <PieChart>
                <Pie data={catData} dataKey="value" cx="50%" cy="50%" innerRadius={48} outerRadius={72} paddingAngle={2}>
                  {catData.map(d => <Cell key={d.name} fill={d.color} />)}
                </Pie>
                <Tooltip content={<ChartTip />} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ flex: 1, paddingLeft: 8 }}>
              {catData.slice(0, 6).map(d => (
                <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 9 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: d.color, flexShrink: 0 }} />
                    <span style={{ fontSize: 11, color: C.sub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</span>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: C.text, fontFamily: "'Google Sans Mono', monospace", flexShrink: 0, marginLeft: 4 }}>
                    {fmt(d.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Income breakdown pie */}
      {incomeData.length > 1 && (
        <Card style={{ marginBottom: 14 }}>
          <SectionTitle>Income Sources</SectionTitle>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <ResponsiveContainer width="50%" height={150}>
              <PieChart>
                <Pie data={incomeData} dataKey="value" cx="50%" cy="50%" outerRadius={65} paddingAngle={2}>
                  {incomeData.map((d, i) => <Cell key={d.name} fill={[C.blue, C.teal, C.amber, C.purple, C.green, '#e65100'][i % 6]} />)}
                </Pie>
                <Tooltip content={<ChartTip />} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ flex: 1, paddingLeft: 8 }}>
              {incomeData.map((d, i) => (
                <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 9 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: [C.blue, C.teal, C.amber, C.purple, C.green, '#e65100'][i % 6], flexShrink: 0 }} />
                    <span style={{ fontSize: 11, color: C.sub }}>{d.name}</span>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: C.text, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(d.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Biggest ticket items */}
      {topExp.length > 0 && (
        <Card style={{ marginBottom: 14 }}>
          <SectionTitle>🎯 Biggest Ticket Items</SectionTitle>
          {topExp.map((e, i) => {
            const cat = catMap[e.categoryId];
            const ann = annualExpense(e, year);
            const pct = totalExpenses > 0 ? (ann / totalExpenses * 100) : 0;
            return (
              <div key={e.id} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, color: C.muted, fontFamily: "'Google Sans Mono', monospace", width: 18 }}>#{i + 1}</span>
                    <div style={{ width: 7, height: 7, borderRadius: '50%', background: cat?.color || C.muted }} />
                    <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{e.name}</span>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: C.red, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(ann)}</span>
                    <span style={{ fontSize: 10, color: C.muted, marginLeft: 6, fontFamily: "'Google Sans Mono', monospace" }}>{pct.toFixed(0)}%</span>
                  </div>
                </div>
                <div style={{ height: 6, background: C.border, borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: cat?.color || C.blue, borderRadius: 4, transition: 'width 0.6s ease' }} />
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* Subscription tracker */}
      {subs.length > 0 && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <SectionTitle>📡 Subscription Burn</SectionTitle>
            <span style={{ fontFamily: "'Google Sans Mono', monospace", fontWeight: 800, color: C.purple, fontSize: 15 }}>{fmt(subMonthly)}/mo</span>
          </div>
          {subs.map(s => {
            const ann = annualExpense(s, year);
            return (
              <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: `1px solid ${C.border}` }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{s.name}</div>
                  {s.comment && <div style={{ fontSize: 11, color: C.muted }}>{s.comment}</div>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.purple, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(s.amount)}/{s.frequency === 'monthly' ? 'mo' : s.frequency}</div>
                  <div style={{ fontSize: 11, color: C.muted, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(ann)}/yr</div>
                </div>
              </div>
            );
          })}
          <div style={{ marginTop: 10, padding: '10px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: C.muted, fontWeight: 600 }}>Annual subscription total</span>
            <span style={{ fontFamily: "'Google Sans Mono', monospace", fontWeight: 800, color: C.purple, fontSize: 14 }}>{fmt(subMonthly * 12)}</span>
          </div>
        </Card>
      )}
    </div>
  );
}
