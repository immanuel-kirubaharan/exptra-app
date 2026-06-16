/**
 * Financial Prediction Engine
 * Pure utility functions for expense prediction, goal scoring, and AI suggestions.
 * No side effects — all functions take data in and return results.
 */

import { Transaction } from '../contexts/TransactionContext';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface MonthlySnapshot {
    year: number;
    month: number;
    income: number;
    expense: number;
    savings: number;
}

export interface CategoryPrediction {
    category: string;
    currentYearTotal: number;
    predictedNextYear: number;
    monthlyAverage: number;
    trend: 'increasing' | 'stable' | 'decreasing';
    changePercent: number;
}

export interface FinancialGoal {
    id: string;
    name: string;
    targetAmount: number;
    targetDate: string; // ISO date string
    createdAt: string;
    currentSaved: number;
}

export interface GoalAnalysis {
    goal: FinancialGoal;
    feasibilityScore: number; // 0–100
    monthlySavingsRequired: number;
    monthsRemaining: number;
    isAchievable: boolean;
    suggestion: string;
}

export interface AISuggestion {
    id: string;
    icon: string;
    title: string;
    description: string;
    potentialSaving: number;
    priority: 'high' | 'medium' | 'low';
}

export interface HealthScoreBreakdown {
    overall: number; // 0–100
    savingsRate: number;
    expenseTrend: number;
    goalProgress: number;
    incomeStability: number;
}

export type SpendingTrend = 'increasing' | 'stable' | 'decreasing';

// ─── Helpers ────────────────────────────────────────────────────────────────

function getMonthlySnapshots(transactions: Transaction[]): MonthlySnapshot[] {
    const map = new Map<string, MonthlySnapshot>();

    for (const t of transactions) {
        const d = new Date(t.date);
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        if (!map.has(key)) {
            map.set(key, { year: d.getFullYear(), month: d.getMonth(), income: 0, expense: 0, savings: 0 });
        }
        const snap = map.get(key)!;
        if (t.type === 'income') snap.income += t.amount;
        else snap.expense += t.amount;
        snap.savings = snap.income - snap.expense;
    }

    return Array.from(map.values()).sort(
        (a, b) => a.year * 12 + a.month - (b.year * 12 + b.month),
    );
}

function weightedMovingAverage(values: number[], weights?: number[]): number {
    if (values.length === 0) return 0;
    const w = weights || values.map((_, i) => i + 1); // linear increasing weights
    const totalWeight = w.reduce((a, b) => a + b, 0);
    return values.reduce((sum, v, i) => sum + v * w[i], 0) / totalWeight;
}

function linearTrend(values: number[]): { slope: number; intercept: number } {
    const n = values.length;
    if (n < 2) return { slope: 0, intercept: values[0] || 0 };
    const xMean = (n - 1) / 2;
    const yMean = values.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
        num += (i - xMean) * (values[i] - yMean);
        den += (i - xMean) ** 2;
    }
    const slope = den === 0 ? 0 : num / den;
    return { slope, intercept: yMean - slope * xMean };
}

// ─── Public API ─────────────────────────────────────────────────────────────

/**
 * Predict monthly expenses for the next 12 months.
 * Uses weighted moving average with seasonal adjustment.
 */
export function predictNextYearExpenses(
    transactions: Transaction[],
): { month: number; year: number; predicted: number }[] {
    const snapshots = getMonthlySnapshots(transactions);
    const expenses = snapshots.map((s) => s.expense);

    if (expenses.length === 0) return [];

    const trend = linearTrend(expenses);
    const baseAvg = weightedMovingAverage(expenses);

    // Build seasonal index (if we have ≥12 months)
    const seasonalIndex = new Array(12).fill(1);
    if (snapshots.length >= 12) {
        const monthTotals = new Array(12).fill(0);
        const monthCounts = new Array(12).fill(0);
        for (const s of snapshots) {
            monthTotals[s.month] += s.expense;
            monthCounts[s.month]++;
        }
        const overallAvg = expenses.reduce((a, b) => a + b, 0) / expenses.length;
        for (let m = 0; m < 12; m++) {
            if (monthCounts[m] > 0 && overallAvg > 0) {
                seasonalIndex[m] = monthTotals[m] / monthCounts[m] / overallAvg;
            }
        }
    }

    const now = new Date();
    const predictions: { month: number; year: number; predicted: number }[] = [];

    for (let i = 1; i <= 12; i++) {
        const futureMonth = (now.getMonth() + i) % 12;
        const futureYear = now.getFullYear() + Math.floor((now.getMonth() + i) / 12);
        const trendValue = trend.slope * (expenses.length + i - 1) + trend.intercept;
        const blended = (baseAvg * 0.4 + trendValue * 0.6) * seasonalIndex[futureMonth];
        predictions.push({
            month: futureMonth,
            year: futureYear,
            predicted: Math.max(0, Math.round(blended)),
        });
    }

    return predictions;
}

/**
 * Predict per-category spending for the next year.
 */
export function predictCategoryBreakdown(transactions: Transaction[]): CategoryPrediction[] {
    const categoryMap = new Map<string, number[]>();
    const snapshots = getMonthlySnapshots(transactions);
    const totalMonths = snapshots.length || 1;

    // Group expenses by category per month
    for (const t of transactions) {
        if (t.type !== 'expense') continue;
        if (!categoryMap.has(t.category)) categoryMap.set(t.category, []);
        categoryMap.get(t.category)!.push(t.amount);
    }

    const currentYear = new Date().getFullYear();
    const results: CategoryPrediction[] = [];

    for (const [category, amounts] of categoryMap.entries()) {
        const total = amounts.reduce((a, b) => a + b, 0);
        const monthlyAvg = total / totalMonths;
        const predictedNextYear = monthlyAvg * 12;

        // Current year total
        const currentYearTotal = transactions
            .filter((t) => t.type === 'expense' && t.category === category && new Date(t.date).getFullYear() === currentYear)
            .reduce((sum, t) => sum + t.amount, 0);

        // Trend — compare first half vs second half of data
        const mid = Math.floor(amounts.length / 2);
        const firstHalf = amounts.slice(0, mid).reduce((a, b) => a + b, 0) / (mid || 1);
        const secondHalf = amounts.slice(mid).reduce((a, b) => a + b, 0) / ((amounts.length - mid) || 1);
        const changePercent = firstHalf > 0 ? ((secondHalf - firstHalf) / firstHalf) * 100 : 0;

        let trend: 'increasing' | 'stable' | 'decreasing' = 'stable';
        if (changePercent > 10) trend = 'increasing';
        else if (changePercent < -10) trend = 'decreasing';

        results.push({ category, currentYearTotal, predictedNextYear, monthlyAverage: monthlyAvg, trend, changePercent });
    }

    return results.sort((a, b) => b.predictedNextYear - a.predictedNextYear);
}

/**
 * Evaluate how achievable a financial goal is given current financial data.
 */
export function calculateGoalFeasibility(
    goal: FinancialGoal,
    transactions: Transaction[],
): GoalAnalysis {
    const snapshots = getMonthlySnapshots(transactions);
    const avgMonthlySavings =
        snapshots.length > 0
            ? snapshots.reduce((sum, s) => sum + s.savings, 0) / snapshots.length
            : 0;

    const remaining = goal.targetAmount - goal.currentSaved;
    const targetDate = new Date(goal.targetDate);
    const now = new Date();
    const monthsRemaining = Math.max(
        1,
        (targetDate.getFullYear() - now.getFullYear()) * 12 + targetDate.getMonth() - now.getMonth(),
    );

    const monthlySavingsRequired = remaining / monthsRemaining;
    const feasibilityRatio = avgMonthlySavings > 0 ? (avgMonthlySavings / monthlySavingsRequired) : 0;
    const feasibilityScore = Math.min(100, Math.max(0, Math.round(feasibilityRatio * 100)));
    const isAchievable = feasibilityScore >= 50;

    let suggestion = '';
    if (feasibilityScore >= 80) {
        suggestion = `Great news! You're on track. Keep saving ₹${Math.round(monthlySavingsRequired).toLocaleString()}/month to hit your goal.`;
    } else if (feasibilityScore >= 50) {
        const gap = monthlySavingsRequired - avgMonthlySavings;
        suggestion = `Almost there! Try to save an extra ₹${Math.round(gap).toLocaleString()}/month to stay on target.`;
    } else if (feasibilityScore >= 25) {
        suggestion = `This goal is ambitious. Consider extending the deadline or reducing the target by ${Math.round((1 - feasibilityRatio) * 100)}%.`;
    } else {
        suggestion = `This goal may need adjustment. Your current savings rate supports about ₹${Math.round(avgMonthlySavings * monthsRemaining).toLocaleString()} in this period.`;
    }

    return { goal, feasibilityScore, monthlySavingsRequired, monthsRemaining, isAchievable, suggestion };
}

/**
 * Generate actionable AI suggestions based on spending patterns.
 */
export function generateSuggestions(
    transactions: Transaction[],
    goals: FinancialGoal[],
): AISuggestion[] {
    const suggestions: AISuggestion[] = [];
    const snapshots = getMonthlySnapshots(transactions);
    if (snapshots.length === 0) return suggestions;

    const categoryPredictions = predictCategoryBreakdown(transactions);
    const avgMonthlyIncome = snapshots.reduce((s, snap) => s + snap.income, 0) / snapshots.length;
    const avgMonthlyExpense = snapshots.reduce((s, snap) => s + snap.expense, 0) / snapshots.length;

    // 1. Top growing categories
    const growingCategories = categoryPredictions.filter((c) => c.trend === 'increasing' && c.changePercent > 15);
    for (const cat of growingCategories.slice(0, 2)) {
        const saving = Math.round(cat.monthlyAverage * 0.2);
        suggestions.push({
            id: `grow_${cat.category}`,
            icon: '📈',
            title: `${cat.category} spending is rising`,
            description: `Your ${cat.category} spending grew ${Math.round(cat.changePercent)}%. Reducing by 20% could save ₹${saving.toLocaleString()}/month.`,
            potentialSaving: saving * 12,
            priority: 'high',
        });
    }

    // 2. Savings rate feedback
    const savingsRate = avgMonthlyIncome > 0 ? ((avgMonthlyIncome - avgMonthlyExpense) / avgMonthlyIncome) * 100 : 0;
    if (savingsRate < 20 && avgMonthlyIncome > 0) {
        suggestions.push({
            id: 'savings_rate',
            icon: '💡',
            title: 'Boost your savings rate',
            description: `Your savings rate is ${Math.round(savingsRate)}%. Aim for at least 20% to build a strong financial cushion.`,
            potentialSaving: Math.round((0.2 * avgMonthlyIncome - (avgMonthlyIncome - avgMonthlyExpense)) * 12),
            priority: 'high',
        });
    } else if (savingsRate >= 20) {
        suggestions.push({
            id: 'savings_good',
            icon: '🎯',
            title: 'Great savings rate!',
            description: `You're saving ${Math.round(savingsRate)}% of your income. Keep it up to reach your goals faster!`,
            potentialSaving: 0,
            priority: 'low',
        });
    }

    // 3. Income stability
    const incomeValues = snapshots.map((s) => s.income).filter((i) => i > 0);
    if (incomeValues.length >= 3) {
        const mean = incomeValues.reduce((a, b) => a + b, 0) / incomeValues.length;
        const variance = incomeValues.reduce((sum, v) => sum + (v - mean) ** 2, 0) / incomeValues.length;
        const cv = mean > 0 ? Math.sqrt(variance) / mean : 0;
        if (cv < 0.15) {
            const monthlySurplus = Math.round(avgMonthlyIncome - avgMonthlyExpense);
            if (monthlySurplus > 0 && goals.length > 0) {
                suggestions.push({
                    id: 'stable_income',
                    icon: '✨',
                    title: 'Consistent income detected',
                    description: `Your income is stable. You can reliably save ₹${monthlySurplus.toLocaleString()}/month toward your "${goals[0].name}" goal.`,
                    potentialSaving: monthlySurplus * 12,
                    priority: 'medium',
                });
            }
        }
    }

    // 4. Top spending category
    if (categoryPredictions.length > 0) {
        const top = categoryPredictions[0];
        if (top.monthlyAverage > avgMonthlyExpense * 0.3) {
            suggestions.push({
                id: 'top_category',
                icon: '🔍',
                title: `${top.category} dominates spending`,
                description: `${top.category} makes up over 30% of your expenses at ₹${Math.round(top.monthlyAverage).toLocaleString()}/month. Small cuts here have big impact.`,
                potentialSaving: Math.round(top.monthlyAverage * 0.15 * 12),
                priority: 'medium',
            });
        }
    }

    // 5. Expense vs income ratio warning
    if (avgMonthlyExpense > avgMonthlyIncome * 0.9 && avgMonthlyIncome > 0) {
        suggestions.push({
            id: 'expense_ratio',
            icon: '⚠️',
            title: 'Expenses approaching income',
            description: `You're spending ${Math.round((avgMonthlyExpense / avgMonthlyIncome) * 100)}% of your income. Try to keep expenses below 80% for financial safety.`,
            potentialSaving: Math.round((avgMonthlyExpense - avgMonthlyIncome * 0.8) * 12),
            priority: 'high',
        });
    }

    return suggestions.sort((a, b) => {
        const prio = { high: 0, medium: 1, low: 2 };
        return prio[a.priority] - prio[b.priority];
    });
}

/**
 * Determine overall spending trend direction.
 */
export function getSpendingTrend(transactions: Transaction[]): {
    trend: SpendingTrend;
    changePercent: number;
} {
    const snapshots = getMonthlySnapshots(transactions);
    if (snapshots.length < 2) return { trend: 'stable', changePercent: 0 };

    const expenses = snapshots.map((s) => s.expense);
    const { slope } = linearTrend(expenses);
    const avg = expenses.reduce((a, b) => a + b, 0) / expenses.length;
    const changePercent = avg > 0 ? (slope / avg) * 100 : 0;

    let trend: SpendingTrend = 'stable';
    if (changePercent > 5) trend = 'increasing';
    else if (changePercent < -5) trend = 'decreasing';

    return { trend, changePercent: Math.round(changePercent * 10) / 10 };
}

/**
 * Calculate a comprehensive financial health score (0–100).
 */
export function calculateHealthScore(
    transactions: Transaction[],
    goals: FinancialGoal[],
): HealthScoreBreakdown {
    const snapshots = getMonthlySnapshots(transactions);

    // 1. Savings rate score (0–30)
    const avgIncome = snapshots.length > 0
        ? snapshots.reduce((s, snap) => s + snap.income, 0) / snapshots.length : 0;
    const avgExpense = snapshots.length > 0
        ? snapshots.reduce((s, snap) => s + snap.expense, 0) / snapshots.length : 0;
    const savingsRate = avgIncome > 0 ? (avgIncome - avgExpense) / avgIncome : 0;
    const savingsScore = Math.min(30, Math.max(0, savingsRate * 100));

    // 2. Expense trend score (0–25) — decreasing is better
    const { changePercent } = getSpendingTrend(transactions);
    const trendScore = Math.min(25, Math.max(0, 25 - changePercent));

    // 3. Goal progress score (0–25)
    let goalScore = 12.5; // default if no goals
    if (goals.length > 0) {
        const analyses = goals.map((g) => calculateGoalFeasibility(g, transactions));
        const avgFeasibility = analyses.reduce((s, a) => s + a.feasibilityScore, 0) / analyses.length;
        goalScore = (avgFeasibility / 100) * 25;
    }

    // 4. Income stability score (0–20)
    const incomes = snapshots.map((s) => s.income).filter((i) => i > 0);
    let stabilityScore = 10; // default
    if (incomes.length >= 3) {
        const mean = incomes.reduce((a, b) => a + b, 0) / incomes.length;
        const variance = incomes.reduce((s, v) => s + (v - mean) ** 2, 0) / incomes.length;
        const cv = mean > 0 ? Math.sqrt(variance) / mean : 1;
        stabilityScore = Math.min(20, Math.max(0, (1 - cv) * 20));
    }

    const overall = Math.round(savingsScore + trendScore + goalScore + stabilityScore);

    return {
        overall: Math.min(100, Math.max(0, overall)),
        savingsRate: Math.round(savingsScore / 30 * 100),
        expenseTrend: Math.round(trendScore / 25 * 100),
        goalProgress: Math.round(goalScore / 25 * 100),
        incomeStability: Math.round(stabilityScore / 20 * 100),
    };
}

/**
 * Get month name from 0-indexed month number.
 */
export function getMonthName(month: number): string {
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return names[month] || '';
}
