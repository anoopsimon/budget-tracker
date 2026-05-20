// ── AUSTRALIAN WORKING DAYS ───────────────────────────────────────────────────
// Public holidays vary by state. Using Victoria as default (closest to Melbourne).
const VIC_PUBLIC_HOLIDAYS_2026 = [
  '2026-01-01', // New Year's Day
  '2026-01-26', // Australia Day
  '2026-03-09', // Labour Day (VIC)
  '2026-04-03', // Good Friday
  '2026-04-04', // Easter Saturday
  '2026-04-05', // Easter Sunday
  '2026-04-06', // Easter Monday
  '2026-04-25', // Anzac Day
  '2026-06-08', // King's Birthday (VIC)
  '2026-09-25', // AFL Grand Final Friday (VIC - estimated)
  '2026-11-03', // Melbourne Cup (Metro Melbourne)
  '2026-12-25', // Christmas Day
  '2026-12-26', // Boxing Day
  '2026-12-28', // Boxing Day substitute
];

const VIC_PUBLIC_HOLIDAYS_2025 = [
  '2025-01-01',
  '2025-01-27', // Australia Day obs
  '2025-03-10', // Labour Day
  '2025-04-18', // Good Friday
  '2025-04-19', // Easter Saturday
  '2025-04-20', // Easter Sunday
  '2025-04-21', // Easter Monday
  '2025-04-25', // Anzac Day
  '2025-06-09', // King's Birthday
  '2025-09-26', // AFL Grand Final Friday
  '2025-11-04', // Melbourne Cup
  '2025-12-25',
  '2025-12-26',
];

function getHolidays(year) {
  if (year === 2025) return new Set(VIC_PUBLIC_HOLIDAYS_2025);
  if (year === 2026) return new Set(VIC_PUBLIC_HOLIDAYS_2026);
  // Generic approximation for other years: ~13 public holidays
  return new Set();
}

function isWeekend(date) {
  const d = date.getDay();
  return d === 0 || d === 6;
}

// Count working days between two dates (inclusive), excluding weekends + public holidays
export function workingDaysBetween(startStr, endStr, year) {
  const holidays = getHolidays(year);
  const start = new Date(startStr || `${year}-01-01`);
  const end = new Date(endStr || `${year}-12-31`);
  // Clamp to year
  const ys = new Date(`${year}-01-01`);
  const ye = new Date(`${year}-12-31`);
  const sd = start < ys ? ys : start;
  const ed = end > ye ? ye : end;
  if (sd > ed) return 0;

  let count = 0;
  const cur = new Date(sd);
  while (cur <= ed) {
    const iso = cur.toISOString().slice(0, 10);
    if (!isWeekend(cur) && !holidays.has(iso)) {
      count++;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

// Total working days in a year (used for full-year contractor calc)
export function totalWorkingDaysInYear(year) {
  return workingDaysBetween(`${year}-01-01`, `${year}-12-31`, year);
}

// Working days in a specific month
export function workingDaysInMonth(year, month) {
  // month: 1-12
  const lastDay = new Date(year, month, 0).getDate();
  return workingDaysBetween(
    `${year}-${String(month).padStart(2, '0')}-01`,
    `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
    year
  );
}

// ── CONTRACTOR INCOME CALC ────────────────────────────────────────────────────
// dailyRate: in-hand after tax
// unpaidLeaveWeeks: weeks NOT worked (school hols, personal leave etc.)
// Returns { annualAmount, monthlyAmount, billableDays, totalWorkingDays, leaveDeduction }
export function calcContractorIncome(dailyRate, unpaidLeaveWeeks, year, startDate, endDate) {
  const totalWD = workingDaysBetween(startDate, endDate, year);
  const leaveDeduction = unpaidLeaveWeeks * 5; // 5 working days per week
  const billableDays = Math.max(0, totalWD - leaveDeduction);
  const annualAmount = dailyRate * billableDays;
  const monthlyAmount = annualAmount / 12;
  return { annualAmount, monthlyAmount, billableDays, totalWorkingDays: totalWD, leaveDeduction };
}

// ── OCCURRENCE CALC (non-contractor) ─────────────────────────────────────────
export function calcOccurrences(freq, startDate, endDate, year) {
  const ys = `${year}-01-01`;
  const ye = `${year}-12-31`;
  const sd = new Date(Math.max(new Date(startDate || ys), new Date(ys)));
  const ed = new Date(Math.min(new Date(endDate || ye), new Date(ye)));
  if (sd > ed) return 0;
  const days = (ed - sd) / 86400000 + 1;
  switch (freq) {
    case 'daily':       return Math.round(days);
    case 'weekly':      return Math.floor(days / 7);
    case 'fortnightly': return Math.floor(days / 14);
    case 'monthly': {
      let c = 0, cur = new Date(sd);
      while (cur <= ed) { c++; cur.setMonth(cur.getMonth() + 1); }
      return c;
    }
    case 'quarterly': {
      let c = 0, cur = new Date(sd);
      while (cur <= ed) { c++; cur.setMonth(cur.getMonth() + 3); }
      return c;
    }
    case 'yearly':  return 1;
    case 'one-off': return 1;
    default: return 0;
  }
}

// ── ANNUAL AMOUNTS ────────────────────────────────────────────────────────────
export function annualExpense(item, year) {
  return item.amount * calcOccurrences(item.frequency, item.startDate, item.endDate, year);
}

export function annualIncome(item, year) {
  if (item.isContractor) {
    const { annualAmount } = calcContractorIncome(
      item.dailyRate, item.unpaidLeaveWeeks || 4, year, item.startDate, item.endDate
    );
    return annualAmount;
  }
  return item.amount * calcOccurrences(item.frequency, item.startDate, item.endDate, year);
}

// ── MONTHLY BREAKDOWN (for charts) ───────────────────────────────────────────
export function monthlyBreakdown(expenses, incomes, year) {
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const monthStart = `${year}-${String(m).padStart(2,'0')}-01`;
    const lastDay = new Date(year, m, 0).getDate();
    const monthEnd = `${year}-${String(m).padStart(2,'0')}-${String(lastDay).padStart(2,'0')}`;

    // Expenses: for each expense, if its window overlaps this month, count it
    let expenseTotal = 0;
    for (const e of expenses) {
      if (e.year !== year) continue;
      const occ = calcOccurrences(e.frequency, monthStart, monthEnd, year);
      // But we need occurrences within the MONTH window clamped to item start/end
      const itemStart = e.startDate || `${year}-01-01`;
      const itemEnd = e.endDate || `${year}-12-31`;
      const clampStart = itemStart > monthStart ? itemStart : monthStart;
      const clampEnd = itemEnd < monthEnd ? itemEnd : monthEnd;
      if (clampStart > clampEnd) continue;
      const mo = calcOccurrences(e.frequency, clampStart, clampEnd, year);
      expenseTotal += e.amount * mo;
    }

    // Income
    let incomeTotal = 0;
    for (const inc of incomes) {
      if (inc.year !== year) continue;
      if (inc.isContractor) {
        // Contractor: each month gets (working days in month / total working days in window) × annual income
        const { annualAmount, totalWorkingDays } = calcContractorIncome(
          inc.dailyRate, inc.unpaidLeaveWeeks || 4, year, inc.startDate, inc.endDate
        );
        if (totalWorkingDays > 0) {
          const wd = workingDaysInMonth(year, m);
          incomeTotal += annualAmount * (wd / totalWorkingDays);
        }
      } else {
        const itemStart = inc.startDate || `${year}-01-01`;
        const itemEnd = inc.endDate || `${year}-12-31`;
        const clampStart = itemStart > monthStart ? itemStart : monthStart;
        const clampEnd = itemEnd < monthEnd ? itemEnd : monthEnd;
        if (clampStart > clampEnd) continue;
        const mo = calcOccurrences(inc.frequency, clampStart, clampEnd, year);
        incomeTotal += inc.amount * mo;
      }
    }

    months.push({
      month: m,
      label: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m-1],
      income: Math.round(incomeTotal),
      expense: Math.round(expenseTotal),
      savings: Math.round(incomeTotal - expenseTotal),
    });
  }
  return months;
}

// ── FORMATTING ────────────────────────────────────────────────────────────────
export function fmt(n) {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency', currency: 'AUD', maximumFractionDigits: 0
  }).format(n || 0);
}

export function fmtDec(n) {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency', currency: 'AUD', minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(n || 0);
}

export function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
