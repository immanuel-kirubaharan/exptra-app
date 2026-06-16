import React, { useEffect, useRef } from 'react';
import {
    Animated,
    Dimensions,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { colors as themeColors } from '../constants/theme';

const { width } = Dimensions.get('window');

interface ProPaywallProps {
    onUpgrade: () => void;
}

export default function ProPaywall({ onUpgrade }: ProPaywallProps) {
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(50)).current;
    const shimmerAnim = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(0.9)).current;
    const badgePulse = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 800,
                useNativeDriver: true,
            }),
            Animated.spring(slideAnim, {
                toValue: 0,
                tension: 50,
                friction: 8,
                useNativeDriver: true,
            }),
            Animated.spring(scaleAnim, {
                toValue: 1,
                tension: 50,
                friction: 7,
                useNativeDriver: true,
            }),
        ]).start();

        // Shimmer loop
        Animated.loop(
            Animated.sequence([
                Animated.timing(shimmerAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
                Animated.timing(shimmerAnim, { toValue: 0, duration: 2000, useNativeDriver: true }),
            ]),
        ).start();

        // Badge pulse
        Animated.loop(
            Animated.sequence([
                Animated.timing(badgePulse, { toValue: 1.08, duration: 1200, useNativeDriver: true }),
                Animated.timing(badgePulse, { toValue: 1, duration: 1200, useNativeDriver: true }),
            ]),
        ).start();
    }, []);

    const shimmerOpacity = shimmerAnim.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [0.6, 1, 0.6],
    });

    const features = [
        { icon: '🔮', title: 'AI Expense Predictions', desc: 'Forecast your next 12 months of spending' },
        { icon: '🎯', title: 'Smart Goal Planner', desc: 'Set goals & get AI-powered feasibility analysis' },
        { icon: '💡', title: 'Personalized Suggestions', desc: 'Actionable tips based on YOUR spending patterns' },
        { icon: '📊', title: 'Financial Health Score', desc: 'Comprehensive health gauge with detailed breakdown' },
        { icon: '📈', title: 'Category Forecasts', desc: 'See which spending areas are growing or shrinking' },
    ];

    return (
        <View style={styles.container}>
            <Animated.View
                style={[
                    styles.card,
                    {
                        opacity: fadeAnim,
                        transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
                    },
                ]}
            >
                {/* Premium Badge */}
                <Animated.View style={[styles.premiumBadge, { transform: [{ scale: badgePulse }] }]}>
                    <Text style={styles.premiumBadgeText}>✨ PRO</Text>
                </Animated.View>

                {/* Title */}
                <Text style={styles.title}>Unlock AI Insights</Text>
                <Text style={styles.subtitle}>
                    Get smart predictions, personalized goals, and AI-powered financial guidance
                </Text>

                {/* Feature List */}
                <View style={styles.featureList}>
                    {features.map((feature, index) => (
                        <Animated.View
                            key={index}
                            style={[
                                styles.featureItem,
                                {
                                    opacity: fadeAnim,
                                    transform: [
                                        {
                                            translateX: fadeAnim.interpolate({
                                                inputRange: [0, 1],
                                                outputRange: [30 * (index + 1), 0],
                                            }),
                                        },
                                    ],
                                },
                            ]}
                        >
                            <View style={styles.featureIconContainer}>
                                <Text style={styles.featureIcon}>{feature.icon}</Text>
                            </View>
                            <View style={styles.featureTextContainer}>
                                <Text style={styles.featureTitle}>{feature.title}</Text>
                                <Text style={styles.featureDesc}>{feature.desc}</Text>
                            </View>
                        </Animated.View>
                    ))}
                </View>

                {/* CTA Button */}
                <TouchableOpacity onPress={onUpgrade} activeOpacity={0.85}>
                    <Animated.View style={[styles.ctaButton, { opacity: shimmerOpacity }]}>
                        <Text style={styles.ctaText}>⚡ Upgrade to Pro</Text>
                    </Animated.View>
                </TouchableOpacity>

                {/* Restore */}
                <TouchableOpacity onPress={onUpgrade} style={styles.restoreButton}>
                    <Text style={styles.restoreText}>Restore Purchase</Text>
                </TouchableOpacity>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: themeColors.background,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    card: {
        width: width - 40,
        backgroundColor: themeColors.surface,
        borderRadius: 24,
        padding: 28,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(124, 58, 237, 0.3)',
        shadowColor: '#7C3AED',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 24,
        elevation: 12,
    },
    premiumBadge: {
        backgroundColor: '#7C3AED',
        paddingHorizontal: 20,
        paddingVertical: 8,
        borderRadius: 20,
        marginBottom: 20,
    },
    premiumBadgeText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '800',
        letterSpacing: 2,
    },
    title: {
        fontSize: 28,
        fontWeight: '800',
        color: themeColors.text,
        textAlign: 'center',
        marginBottom: 10,
    },
    subtitle: {
        fontSize: 15,
        color: themeColors.muted,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 24,
        paddingHorizontal: 10,
    },
    featureList: {
        width: '100%',
        marginBottom: 28,
    },
    featureItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    featureIconContainer: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: 'rgba(124, 58, 237, 0.12)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 14,
    },
    featureIcon: {
        fontSize: 22,
    },
    featureTextContainer: {
        flex: 1,
    },
    featureTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: themeColors.text,
        marginBottom: 2,
    },
    featureDesc: {
        fontSize: 12,
        color: themeColors.muted,
        lineHeight: 17,
    },
    ctaButton: {
        width: width - 96,
        paddingVertical: 16,
        borderRadius: 16,
        alignItems: 'center',
        backgroundColor: '#7C3AED',
        shadowColor: '#7C3AED',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 12,
        elevation: 8,
    },
    ctaText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    restoreButton: {
        marginTop: 16,
        padding: 8,
    },
    restoreText: {
        fontSize: 13,
        color: themeColors.muted,
        textDecorationLine: 'underline',
    },
});
