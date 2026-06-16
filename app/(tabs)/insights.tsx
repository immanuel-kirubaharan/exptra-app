import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Alert,
    Animated,
    Dimensions,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { Card } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import ProPaywall from '../../components/ProPaywall';
import { CATEGORY_ICONS } from '../../constants/categories';
import { colors as themeColors } from '../../constants/theme';
import { useApp } from '../../contexts/AppContext';
import { useAuth } from '../../contexts/AuthContext';
import { useTransactions } from '../../contexts/TransactionContext';
import {
    calculateGoalFeasibility,
    calculateHealthScore,
    FinancialGoal,
    generateSuggestions,
    getMonthName,
    getSpendingTrend,
    HealthScoreBreakdown,
    predictCategoryBreakdown,
    predictNextYearExpenses
} from '../../utils/financialEngine';

const { width } = Dimensions.get('window');
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ─── Goal Form Modal ────────────────────────────────────────────────────────

function GoalFormModal({
    visible,
    onClose,
    onSave,
}: {
    visible: boolean;
    onClose: () => void;
    onSave: (goal: Omit<FinancialGoal, 'id' | 'createdAt'>) => void;
}) {
    const [name, setName] = useState('');
    const [targetAmount, setTargetAmount] = useState('');
    const [months, setMonths] = useState('12');
    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible) {
            Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
        }
    }, [visible]);

    const handleSave = () => {
        const amt = parseFloat(targetAmount);
        if (!name.trim()) { Alert.alert('Error', 'Please enter a goal name'); return; }
        if (isNaN(amt) || amt <= 0) { Alert.alert('Error', 'Please enter a valid amount'); return; }
        const m = parseInt(months, 10);
        if (isNaN(m) || m <= 0) { Alert.alert('Error', 'Please enter valid months'); return; }

        const target = new Date();
        target.setMonth(target.getMonth() + m);

        onSave({
            name: name.trim(),
            targetAmount: amt,
            targetDate: target.toISOString(),
            currentSaved: 0,
        });
        setName('');
        setTargetAmount('');
        setMonths('12');
        onClose();
    };

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <View style={gStyles.modalOverlay}>
                <Animated.View style={[gStyles.modalCard, { opacity: fadeAnim }]}>
                    <Text style={gStyles.modalTitle}>🎯 New Financial Goal</Text>

                    <Text style={gStyles.inputLabel}>Goal Name</Text>
                    <TextInput
                        style={gStyles.textInput}
                        value={name}
                        onChangeText={setName}
                        placeholder="e.g. Emergency Fund"
                        placeholderTextColor={themeColors.muted}
                    />

                    <Text style={gStyles.inputLabel}>Target Amount (₹)</Text>
                    <TextInput
                        style={gStyles.textInput}
                        value={targetAmount}
                        onChangeText={setTargetAmount}
                        placeholder="e.g. 100000"
                        keyboardType="decimal-pad"
                        placeholderTextColor={themeColors.muted}
                    />

                    <Text style={gStyles.inputLabel}>Timeline (months)</Text>
                    <TextInput
                        style={gStyles.textInput}
                        value={months}
                        onChangeText={setMonths}
                        placeholder="12"
                        keyboardType="number-pad"
                        placeholderTextColor={themeColors.muted}
                    />

                    <View style={gStyles.modalButtons}>
                        <TouchableOpacity style={gStyles.saveBtn} onPress={handleSave}>
                            <Text style={gStyles.saveBtnText}>Create Goal</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={gStyles.cancelBtn} onPress={onClose}>
                            <Text style={gStyles.cancelBtnText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );
}

// ─── Animated Counter ───────────────────────────────────────────────────────

function AnimatedCounter({ value, prefix = '', suffix = '', style }: { value: number; prefix?: string; suffix?: string; style?: any }) {
    const animVal = useRef(new Animated.Value(0)).current;
    const [display, setDisplay] = useState(0);

    useEffect(() => {
        animVal.setValue(0);
        Animated.timing(animVal, { toValue: value, duration: 1200, useNativeDriver: false }).start();
        const listener = animVal.addListener(({ value: v }) => setDisplay(Math.round(v)));
        return () => animVal.removeListener(listener);
    }, [value]);

    return <Text style={style}>{prefix}{display.toLocaleString()}{suffix}</Text>;
}

// ─── Progress Ring ──────────────────────────────────────────────────────────

function ProgressRing({ progress, size = 80, strokeWidth = 8, color = '#7C3AED' }: {
    progress: number; size?: number; strokeWidth?: number; color?: string;
}) {
    const animVal = useRef(new Animated.Value(0)).current;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const clampedProgress = Math.min(100, Math.max(0, progress));

    useEffect(() => {
        Animated.spring(animVal, { toValue: clampedProgress, tension: 30, friction: 10, useNativeDriver: false }).start();
    }, [clampedProgress]);

    const strokeDashoffset = animVal.interpolate({
        inputRange: [0, 100],
        outputRange: [circumference, 0],
    });

    return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
                <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke="rgba(124, 58, 237, 0.15)"
                    strokeWidth={strokeWidth}
                    fill="none"
                />
                <AnimatedCircle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={color}
                    strokeWidth={strokeWidth}
                    fill="none"
                    strokeDasharray={`${circumference} ${circumference}`}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                />
            </Svg>
            <View style={{ position: 'absolute', alignItems: 'center' }}>
                <AnimatedCounter value={clampedProgress} suffix="%" style={{ fontSize: 18, fontWeight: '800', color: themeColors.text }} />
            </View>
        </View>
    );
}

// ─── Health Score Gauge ─────────────────────────────────────────────────────

function HealthScoreGauge({ score, breakdown }: { score: number; breakdown: HealthScoreBreakdown }) {
    const animVal = useRef(new Animated.Value(0)).current;
    const barAnimVal = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.spring(animVal, { toValue: 1, tension: 30, friction: 8, useNativeDriver: true }),
            Animated.spring(barAnimVal, { toValue: 1, tension: 30, friction: 8, useNativeDriver: false }),
        ]).start();
    }, []);

    const getScoreColor = (s: number) => {
        if (s >= 75) return '#10B981';
        if (s >= 50) return '#F59E0B';
        if (s >= 25) return '#F97316';
        return '#EF4444';
    };

    const getScoreLabel = (s: number) => {
        if (s >= 75) return 'Excellent';
        if (s >= 50) return 'Good';
        if (s >= 25) return 'Fair';
        return 'Needs Work';
    };

    const metrics = [
        { label: 'Savings Rate', value: breakdown.savingsRate, icon: '💰' },
        { label: 'Expense Trend', value: breakdown.expenseTrend, icon: '📉' },
        { label: 'Goal Progress', value: breakdown.goalProgress, icon: '🎯' },
        { label: 'Income Stability', value: breakdown.incomeStability, icon: '📊' },
    ];

    return (
        <Animated.View style={[styles.healthCard, { opacity: animVal, transform: [{ scale: animVal }] }]}>
            <View style={styles.healthGaugeContainer}>
                <ProgressRing progress={score} size={140} strokeWidth={12} color={getScoreColor(score)} />
                <Text style={[styles.healthLabel, { color: getScoreColor(score) }]}>{getScoreLabel(score)}</Text>
            </View>

            <View style={styles.healthMetrics}>
                {metrics.map((m, i) => (
                    <View key={i} style={styles.healthMetricItem}>
                        <Text style={styles.healthMetricIcon}>{m.icon}</Text>
                        <View style={styles.healthMetricBarBg}>
                            <Animated.View
                                style={[
                                    styles.healthMetricBarFill,
                                    {
                                        width: barAnimVal.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${m.value}%`] }),
                                        backgroundColor: getScoreColor(m.value),
                                    },
                                ]}
                            />
                        </View>
                        <Text style={styles.healthMetricLabel}>{m.label}</Text>
                    </View>
                ))}
            </View>
        </Animated.View>
    );
}

// ─── Main Insights Screen ───────────────────────────────────────────────────

export default function InsightsScreen() {
    const { settings, updateSettings } = useApp();
    const { user } = useAuth();
    const { transactions } = useTransactions();
    const insets = useSafeAreaInsets();

    const [goals, setGoals] = useState<FinancialGoal[]>([]);
    const [showGoalModal, setShowGoalModal] = useState(false);

    // Animations (native driver: opacity/transform only)
    const headerFade = useRef(new Animated.Value(0)).current;
    const sectionAnims = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0))).current;
    // Separate non-native anim for bar chart height
    const barChartAnim = useRef(new Animated.Value(0)).current;

    // Load goals from storage
    useEffect(() => {
        if (user) {
            AsyncStorage.getItem(`goals_${user.uid}`).then((data) => {
                if (data) setGoals(JSON.parse(data));
            });
        }
    }, [user]);

    // Save goals
    const saveGoals = useCallback(async (newGoals: FinancialGoal[]) => {
        if (!user) return;
        setGoals(newGoals);
        await AsyncStorage.setItem(`goals_${user.uid}`, JSON.stringify(newGoals));
    }, [user]);

    // Staggered entrance animations
    useEffect(() => {
        if (settings.isProUser) {
            Animated.timing(headerFade, { toValue: 1, duration: 600, useNativeDriver: true }).start();
            sectionAnims.forEach((anim, i) => {
                Animated.spring(anim, {
                    toValue: 1,
                    tension: 40,
                    friction: 8,
                    delay: 200 + i * 150,
                    useNativeDriver: true,
                }).start();
            });
            // Bar chart height animation (non-native)
            Animated.timing(barChartAnim, { toValue: 1, duration: 800, delay: 400, useNativeDriver: false }).start();
        }
    }, [settings.isProUser]);

    // ─── Computed Data ──────────────────────────────────────────────────

    const predictions = predictNextYearExpenses(transactions);
    const categoryPredictions = predictCategoryBreakdown(transactions);
    const goalAnalyses = goals.map((g) => calculateGoalFeasibility(g, transactions));
    const suggestions = generateSuggestions(transactions, goals);
    const healthScore = calculateHealthScore(transactions, goals);
    const spendingTrend = getSpendingTrend(transactions);

    const totalPredictedNextYear = predictions.reduce((s, p) => s + p.predicted, 0);
    const currentYearExpense = transactions
        .filter((t) => t.type === 'expense' && new Date(t.date).getFullYear() === new Date().getFullYear())
        .reduce((s, t) => s + t.amount, 0);

    // ─── Handlers ─────────────────────────────────────────────────────

    const handleUpgrade = async () => {
        await updateSettings({ isProUser: true });
    };

    const handleAddGoal = (goalData: Omit<FinancialGoal, 'id' | 'createdAt'>) => {
        const newGoal: FinancialGoal = {
            ...goalData,
            id: Date.now().toString() + Math.random().toString(36).substring(2, 9),
            createdAt: new Date().toISOString(),
        };
        saveGoals([...goals, newGoal]);
    };

    const handleDeleteGoal = (id: string) => {
        Alert.alert('Delete Goal', 'Are you sure you want to delete this goal?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => saveGoals(goals.filter((g) => g.id !== id)) },
        ]);
    };

    // ─── Paywall Gate ─────────────────────────────────────────────────

    if (!settings.isProUser) {
        return <ProPaywall onUpgrade={handleUpgrade} />;
    }

    // ─── Animated Section Wrapper ──────────────────────────────────────

    const Section = ({ index, children, style }: { index: number; children: React.ReactNode; style?: any }) => (
        <Animated.View
            style={[
                {
                    opacity: sectionAnims[index],
                    transform: [
                        {
                            translateY: sectionAnims[index].interpolate({
                                inputRange: [0, 1],
                                outputRange: [30, 0],
                            }),
                        },
                        {
                            scale: sectionAnims[index].interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.95, 1],
                            }),
                        },
                    ],
                },
                style,
            ]}
        >
            {children}
        </Animated.View>
    );

    // ─── Render Sections ──────────────────────────────────────────────

    const getTrendIcon = () => {
        if (spendingTrend.trend === 'increasing') return '📈';
        if (spendingTrend.trend === 'decreasing') return '📉';
        return '➡️';
    };

    const getTrendColor = () => {
        if (spendingTrend.trend === 'increasing') return '#EF4444';
        if (spendingTrend.trend === 'decreasing') return '#10B981';
        return '#F59E0B';
    };

    const getFeasibilityColor = (score: number) => {
        if (score >= 70) return '#10B981';
        if (score >= 40) return '#F59E0B';
        return '#EF4444';
    };

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                {/* Header */}
                <Animated.View style={[styles.header, { opacity: headerFade }]}>
                    <View style={styles.headerRow}>
                        <Text style={styles.headerTitle}>AI Insights</Text>
                        <View style={styles.proBadge}>
                            <Text style={styles.proBadgeText}>✨ PRO</Text>
                        </View>
                    </View>
                    <Text style={styles.headerSubtitle}>AI-powered financial predictions & guidance</Text>
                </Animated.View>

                {/* Section 1: Expense Forecast */}
                <Section index={0}>
                    <Card style={styles.sectionCard}>
                        <Card.Content>
                            <View style={styles.sectionHeaderRow}>
                                <Text style={styles.sectionTitle}>🔮 Expense Forecast</Text>
                                <View style={[styles.trendBadge, { backgroundColor: getTrendColor() + '20' }]}>
                                    <Text style={styles.trendBadgeText}>
                                        {getTrendIcon()} {Math.abs(spendingTrend.changePercent)}%
                                    </Text>
                                </View>
                            </View>

                            {predictions.length > 0 ? (
                                <>
                                    {/* Comparison */}
                                    <View style={styles.comparisonRow}>
                                        <View style={styles.comparisonItem}>
                                            <Text style={styles.comparisonLabel}>This Year</Text>
                                            <AnimatedCounter
                                                value={currentYearExpense}
                                                prefix="₹"
                                                style={styles.comparisonValue}
                                            />
                                        </View>
                                        <Text style={styles.comparisonArrow}>→</Text>
                                        <View style={styles.comparisonItem}>
                                            <Text style={styles.comparisonLabel}>Next Year (Predicted)</Text>
                                            <AnimatedCounter
                                                value={totalPredictedNextYear}
                                                prefix="₹"
                                                style={[styles.comparisonValue, { color: '#7C3AED' }]}
                                            />
                                        </View>
                                    </View>

                                    {/* Bar Chart */}
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chartScroll}>
                                        <View style={styles.barChart}>
                                            {predictions.map((p, i) => {
                                                const maxVal = Math.max(...predictions.map((x) => x.predicted), 1);
                                                const barHeight = (p.predicted / maxVal) * 120;
                                                return (
                                                    <View key={i} style={styles.barItem}>
                                                        <Text style={styles.barValue}>₹{(p.predicted / 1000).toFixed(0)}K</Text>
                                                        <Animated.View
                                                            style={[
                                                                styles.bar,
                                                                {
                                                                    height: barChartAnim.interpolate({
                                                                        inputRange: [0, 1],
                                                                        outputRange: [0, barHeight],
                                                                    }),
                                                                    backgroundColor: i % 2 === 0 ? '#7C3AED' : '#9B59B6',
                                                                },
                                                            ]}
                                                        />
                                                        <Text style={styles.barLabel}>{getMonthName(p.month)}</Text>
                                                    </View>
                                                );
                                            })}
                                        </View>
                                    </ScrollView>
                                </>
                            ) : (
                                <View style={styles.emptyState}>
                                    <Text style={styles.emptyIcon}>📊</Text>
                                    <Text style={styles.emptyText}>Add more transactions to see predictions</Text>
                                </View>
                            )}
                        </Card.Content>
                    </Card>
                </Section>

                {/* Section 2: Category Predictions */}
                <Section index={1}>
                    <Card style={styles.sectionCard}>
                        <Card.Content>
                            <Text style={styles.sectionTitle}>📂 Category Forecast</Text>
                            {categoryPredictions.length > 0 ? (
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
                                    {categoryPredictions.slice(0, 8).map((cat, i) => (
                                        <View key={i} style={styles.categoryCard}>
                                            <Text style={styles.categoryCardIcon}>{CATEGORY_ICONS[cat.category] || '📄'}</Text>
                                            <Text style={styles.categoryCardName} numberOfLines={1}>{cat.category}</Text>
                                            <AnimatedCounter
                                                value={Math.round(cat.monthlyAverage)}
                                                prefix="₹"
                                                suffix="/mo"
                                                style={styles.categoryCardAmount}
                                            />
                                            <View style={[styles.categoryTrendBadge, {
                                                backgroundColor: cat.trend === 'increasing' ? '#EF444420' : cat.trend === 'decreasing' ? '#10B98120' : '#F59E0B20',
                                            }]}>
                                                <Text style={styles.categoryTrendText}>
                                                    {cat.trend === 'increasing' ? '↑' : cat.trend === 'decreasing' ? '↓' : '→'}
                                                    {' '}{Math.abs(Math.round(cat.changePercent))}%
                                                </Text>
                                            </View>
                                        </View>
                                    ))}
                                </ScrollView>
                            ) : (
                                <View style={styles.emptyState}>
                                    <Text style={styles.emptyIcon}>📂</Text>
                                    <Text style={styles.emptyText}>No category data available yet</Text>
                                </View>
                            )}
                        </Card.Content>
                    </Card>
                </Section>

                {/* Section 3: Financial Goals */}
                <Section index={2}>
                    <Card style={styles.sectionCard}>
                        <Card.Content>
                            <View style={styles.sectionHeaderRow}>
                                <Text style={styles.sectionTitle}>🎯 Financial Goals</Text>
                                <TouchableOpacity style={styles.addGoalBtn} onPress={() => setShowGoalModal(true)}>
                                    <Text style={styles.addGoalBtnText}>+ Add</Text>
                                </TouchableOpacity>
                            </View>

                            {goalAnalyses.length > 0 ? (
                                goalAnalyses.map((analysis, i) => (
                                    <View key={i} style={styles.goalCard}>
                                        <View style={styles.goalHeader}>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.goalName}>{analysis.goal.name}</Text>
                                                <Text style={styles.goalTarget}>
                                                    Target: ₹{analysis.goal.targetAmount.toLocaleString()} • {analysis.monthsRemaining} months left
                                                </Text>
                                            </View>
                                            <ProgressRing
                                                progress={analysis.feasibilityScore}
                                                size={64}
                                                strokeWidth={6}
                                                color={getFeasibilityColor(analysis.feasibilityScore)}
                                            />
                                        </View>

                                        <View style={styles.goalStats}>
                                            <View style={styles.goalStatItem}>
                                                <Text style={styles.goalStatLabel}>Monthly needed</Text>
                                                <Text style={styles.goalStatValue}>₹{Math.round(analysis.monthlySavingsRequired).toLocaleString()}</Text>
                                            </View>
                                            <View style={[styles.goalFeasibilityBadge, { backgroundColor: getFeasibilityColor(analysis.feasibilityScore) + '20' }]}>
                                                <Text style={[styles.goalFeasibilityText, { color: getFeasibilityColor(analysis.feasibilityScore) }]}>
                                                    {analysis.isAchievable ? '✅ Achievable' : '⚠️ Stretch'}
                                                </Text>
                                            </View>
                                        </View>

                                        <View style={styles.goalSuggestion}>
                                            <Text style={styles.goalSuggestionIcon}>💡</Text>
                                            <Text style={styles.goalSuggestionText}>{analysis.suggestion}</Text>
                                        </View>

                                        <TouchableOpacity style={styles.deleteGoalBtn} onPress={() => handleDeleteGoal(analysis.goal.id)}>
                                            <Text style={styles.deleteGoalText}>Remove</Text>
                                        </TouchableOpacity>
                                    </View>
                                ))
                            ) : (
                                <View style={styles.emptyState}>
                                    <Text style={styles.emptyIcon}>🎯</Text>
                                    <Text style={styles.emptyText}>No goals yet. Tap "+ Add" to create your first goal!</Text>
                                </View>
                            )}
                        </Card.Content>
                    </Card>
                </Section>

                {/* Section 4: AI Suggestions */}
                <Section index={3}>
                    <Card style={styles.sectionCard}>
                        <Card.Content>
                            <Text style={styles.sectionTitle}>💡 AI Suggestions</Text>
                            {suggestions.length > 0 ? (
                                suggestions.map((sug, i) => (
                                    <View key={i} style={styles.suggestionCard}>
                                        <View style={styles.suggestionHeader}>
                                            <Text style={styles.suggestionIcon}>{sug.icon}</Text>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.suggestionTitle}>{sug.title}</Text>
                                                <Text style={styles.suggestionDesc}>{sug.description}</Text>
                                            </View>
                                            <View style={[styles.priorityBadge, {
                                                backgroundColor: sug.priority === 'high' ? '#EF444420' : sug.priority === 'medium' ? '#F59E0B20' : '#10B98120'
                                            }]}>
                                                <Text style={[styles.priorityText, {
                                                    color: sug.priority === 'high' ? '#EF4444' : sug.priority === 'medium' ? '#F59E0B' : '#10B981'
                                                }]}>
                                                    {sug.priority.toUpperCase()}
                                                </Text>
                                            </View>
                                        </View>
                                        {sug.potentialSaving > 0 && (
                                            <Text style={styles.savingPotential}>
                                                Potential annual saving: ₹{sug.potentialSaving.toLocaleString()}
                                            </Text>
                                        )}
                                    </View>
                                ))
                            ) : (
                                <View style={styles.emptyState}>
                                    <Text style={styles.emptyIcon}>💡</Text>
                                    <Text style={styles.emptyText}>Add more transactions to receive personalized tips</Text>
                                </View>
                            )}
                        </Card.Content>
                    </Card>
                </Section>

                {/* Section 5: Financial Health Score */}
                <Section index={4}>
                    <Card style={styles.sectionCard}>
                        <Card.Content>
                            <Text style={styles.sectionTitle}>❤️ Financial Health</Text>
                            <HealthScoreGauge score={healthScore.overall} breakdown={healthScore} />
                        </Card.Content>
                    </Card>
                </Section>
            </ScrollView>

            {/* Goal Form Modal */}
            <GoalFormModal
                visible={showGoalModal}
                onClose={() => setShowGoalModal(false)}
                onSave={handleAddGoal}
            />
        </View>
    );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: themeColors.background,
    },
    header: {
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 12,
        backgroundColor: themeColors.background,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerTitle: {
        fontSize: 32,
        fontWeight: '800',
        color: themeColors.text,
    },
    proBadge: {
        backgroundColor: '#7C3AED',
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 14,
    },
    proBadgeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 1,
    },
    headerSubtitle: {
        fontSize: 14,
        color: themeColors.muted,
        marginTop: 4,
    },
    sectionCard: {
        marginHorizontal: 16,
        marginTop: 16,
        borderRadius: 20,
        backgroundColor: themeColors.surface,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: themeColors.text,
    },

    // ─ Trend Badge ─
    trendBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
    },
    trendBadgeText: {
        fontSize: 12,
        fontWeight: '700',
        color: themeColors.text,
    },

    // ─ Comparison ─
    comparisonRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 16,
        marginBottom: 12,
        paddingHorizontal: 4,
    },
    comparisonItem: {
        flex: 1,
        alignItems: 'center',
    },
    comparisonLabel: {
        fontSize: 11,
        color: themeColors.muted,
        marginBottom: 4,
        fontWeight: '600',
    },
    comparisonValue: {
        fontSize: 20,
        fontWeight: '800',
        color: themeColors.text,
    },
    comparisonArrow: {
        fontSize: 20,
        color: themeColors.muted,
        marginHorizontal: 8,
    },

    // ─ Bar Chart ─
    chartScroll: {
        marginTop: 8,
    },
    barChart: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        paddingVertical: 8,
        gap: 8,
    },
    barItem: {
        alignItems: 'center',
        width: 48,
    },
    barValue: {
        fontSize: 9,
        fontWeight: '600',
        color: themeColors.muted,
        marginBottom: 4,
    },
    bar: {
        width: 32,
        borderRadius: 8,
        minHeight: 4,
    },
    barLabel: {
        fontSize: 10,
        fontWeight: '600',
        color: themeColors.muted,
        marginTop: 6,
    },

    // ─ Category Cards ─
    categoryCard: {
        width: 130,
        backgroundColor: themeColors.card,
        borderRadius: 16,
        padding: 14,
        marginRight: 10,
        alignItems: 'center',
    },
    categoryCardIcon: {
        fontSize: 28,
        marginBottom: 8,
    },
    categoryCardName: {
        fontSize: 12,
        fontWeight: '700',
        color: themeColors.text,
        textAlign: 'center',
        marginBottom: 4,
    },
    categoryCardAmount: {
        fontSize: 14,
        fontWeight: '800',
        color: '#7C3AED',
        marginBottom: 6,
    },
    categoryTrendBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    categoryTrendText: {
        fontSize: 10,
        fontWeight: '700',
        color: themeColors.text,
    },

    // ─ Goals ─
    addGoalBtn: {
        backgroundColor: '#7C3AED',
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 12,
    },
    addGoalBtnText: {
        color: '#fff',
        fontSize: 13,
        fontWeight: '700',
    },
    goalCard: {
        backgroundColor: themeColors.card,
        borderRadius: 16,
        padding: 16,
        marginTop: 12,
    },
    goalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    goalName: {
        fontSize: 17,
        fontWeight: '700',
        color: themeColors.text,
        marginBottom: 4,
    },
    goalTarget: {
        fontSize: 12,
        color: themeColors.muted,
    },
    goalStats: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 12,
    },
    goalStatItem: {},
    goalStatLabel: {
        fontSize: 11,
        color: themeColors.muted,
        marginBottom: 2,
    },
    goalStatValue: {
        fontSize: 16,
        fontWeight: '700',
        color: themeColors.text,
    },
    goalFeasibilityBadge: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
    },
    goalFeasibilityText: {
        fontSize: 12,
        fontWeight: '700',
    },
    goalSuggestion: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        backgroundColor: 'rgba(124, 58, 237, 0.08)',
        borderRadius: 12,
        padding: 12,
        marginTop: 12,
    },
    goalSuggestionIcon: {
        fontSize: 16,
        marginRight: 8,
        marginTop: 1,
    },
    goalSuggestionText: {
        flex: 1,
        fontSize: 13,
        color: themeColors.muted,
        lineHeight: 19,
    },
    deleteGoalBtn: {
        alignSelf: 'flex-end',
        marginTop: 10,
        paddingHorizontal: 12,
        paddingVertical: 4,
    },
    deleteGoalText: {
        fontSize: 12,
        color: themeColors.danger,
        fontWeight: '600',
    },

    // ─ Suggestions ─
    suggestionCard: {
        backgroundColor: themeColors.card,
        borderRadius: 14,
        padding: 14,
        marginTop: 10,
    },
    suggestionHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    suggestionIcon: {
        fontSize: 24,
        marginRight: 12,
        marginTop: 2,
    },
    suggestionTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: themeColors.text,
        marginBottom: 4,
    },
    suggestionDesc: {
        fontSize: 12,
        color: themeColors.muted,
        lineHeight: 18,
    },
    priorityBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        marginLeft: 8,
    },
    priorityText: {
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    savingPotential: {
        fontSize: 12,
        fontWeight: '600',
        color: '#10B981',
        marginTop: 8,
        paddingLeft: 36,
    },

    // ─ Health Score ─
    healthCard: {
        marginTop: 12,
    },
    healthGaugeContainer: {
        alignItems: 'center',
        marginBottom: 20,
    },
    healthLabel: {
        fontSize: 16,
        fontWeight: '700',
        marginTop: 10,
    },
    healthMetrics: {
        gap: 12,
    },
    healthMetricItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    healthMetricIcon: {
        fontSize: 18,
        width: 26,
        textAlign: 'center',
    },
    healthMetricBarBg: {
        flex: 1,
        height: 8,
        backgroundColor: 'rgba(255, 255, 255, 0.06)',
        borderRadius: 4,
        overflow: 'hidden',
    },
    healthMetricBarFill: {
        height: '100%',
        borderRadius: 4,
    },
    healthMetricLabel: {
        fontSize: 11,
        color: themeColors.muted,
        width: 90,
        fontWeight: '600',
    },

    // ─ Empty State ─
    emptyState: {
        alignItems: 'center',
        paddingVertical: 30,
    },
    emptyIcon: {
        fontSize: 40,
        marginBottom: 10,
    },
    emptyText: {
        fontSize: 14,
        color: themeColors.muted,
        textAlign: 'center',
    },
});

// ─── Goal Modal Styles ──────────────────────────────────────────────────────

const gStyles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalCard: {
        width: width - 40,
        backgroundColor: themeColors.surface,
        borderRadius: 24,
        padding: 24,
        borderWidth: 1,
        borderColor: 'rgba(124, 58, 237, 0.2)',
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: '800',
        color: themeColors.text,
        marginBottom: 20,
        textAlign: 'center',
    },
    inputLabel: {
        fontSize: 13,
        fontWeight: '600',
        color: themeColors.muted,
        marginBottom: 6,
        marginTop: 12,
    },
    textInput: {
        backgroundColor: themeColors.card,
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 16,
        color: themeColors.text,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
    },
    modalButtons: {
        marginTop: 24,
        gap: 10,
    },
    saveBtn: {
        backgroundColor: '#7C3AED',
        paddingVertical: 14,
        borderRadius: 14,
        alignItems: 'center',
    },
    saveBtnText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    cancelBtn: {
        paddingVertical: 10,
        alignItems: 'center',
    },
    cancelBtnText: {
        color: themeColors.muted,
        fontSize: 14,
        fontWeight: '600',
    },
});
