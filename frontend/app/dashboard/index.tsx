import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface UserData {
  id: string;
  first_name: string;
  email: string;
}

interface ProgressData {
  baseline_bpi: number;
  current_bpi: number;
  improvement: number;
  total_weeks: number;
  weekly_data: Array<{
    week: number;
    bpi_score: number;
    coverage: number;
    density: number;
    irritation: number;
    date: string;
  }>;
}

interface Recommendation {
  tier: string;
  description: string;
  reason: string;
}

export default function DashboardScreen() {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [progressData, setProgressData] = useState<ProgressData | null>(null);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadUserData = async () => {
    try {
      const storedUserData = await AsyncStorage.getItem('user_data');
      if (storedUserData) {
        setUserData(JSON.parse(storedUserData));
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const loadProgress = async () => {
    try {
      const token = await AsyncStorage.getItem('auth_token');
      const response = await fetch(`${API_BASE_URL}/api/progress`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.weekly_data) {
          setProgressData(data);
        }
      }
    } catch (error) {
      console.error('Error loading progress:', error);
    }
  };

  const loadRecommendation = async () => {
    try {
      const token = await AsyncStorage.getItem('auth_token');
      const response = await fetch(`${API_BASE_URL}/api/recommendations`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setRecommendation(data);
      }
    } catch (error) {
      console.error('Error loading recommendations:', error);
    }
  };

  const loadDashboardData = async () => {
    setLoading(true);
    await Promise.all([
      loadUserData(),
      loadProgress(),
      loadRecommendation(),
    ]);
    setLoading(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const navigateToCamera = () => {
    router.push('/camera');
  };

  const navigateToProgress = () => {
    router.push('/progress');
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.multiRemove(['auth_token', 'user_data', 'onboarding_completed']);
            router.replace('/');
          },
        },
      ]
    );
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'starter': return '#10B981';
      case 'growth': return '#F59E0B';
      case 'max': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getTierIcon = (tier: string) => {
    switch (tier) {
      case 'starter': return '🌱';
      case 'growth': return '🚀';
      case 'max': return '⚡';
      default: return '📦';
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Loading dashboard...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const hasProgressData = progressData && progressData.weekly_data.length > 0;
  const currentWeek = hasProgressData ? Math.max(...progressData.weekly_data.map(d => d.week)) + 1 : 1;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#4F46E5" />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.welcomeText}>Welcome back,</Text>
            <Text style={styles.nameText}>{userData?.first_name || 'User'}!</Text>
          </View>
          <TouchableOpacity style={styles.profileButton} onPress={handleLogout}>
            <Text style={styles.profileIcon}>👤</Text>
          </TouchableOpacity>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActionsContainer}>
          <Text style={styles.sectionTitle}>Week {currentWeek} Actions</Text>
          <View style={styles.quickActions}>
            <TouchableOpacity style={styles.primaryAction} onPress={navigateToCamera}>
              <View style={styles.actionIcon}>
                <Text style={styles.actionEmoji}>📸</Text>
              </View>
              <Text style={styles.actionTitle}>Take Weekly Photo</Text>
              <Text style={styles.actionSubtitle}>Capture this week's progress</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryAction} onPress={navigateToProgress}>
              <View style={styles.actionIcon}>
                <Text style={styles.actionEmoji}>📊</Text>
              </View>
              <Text style={styles.actionTitle}>View Progress</Text>
              <Text style={styles.actionSubtitle}>See detailed analytics</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Progress Overview */}
        {hasProgressData ? (
          <View style={styles.progressOverviewContainer}>
            <Text style={styles.sectionTitle}>Progress Overview</Text>
            <View style={styles.progressCard}>
              <View style={styles.bpiContainer}>
                <Text style={styles.bpiLabel}>Current BPI Score</Text>
                <Text style={styles.bpiScore}>{Math.round(progressData.current_bpi)}</Text>
                <Text style={styles.bpiImprovement}>
                  {progressData.improvement >= 0 ? '+' : ''}{Math.round(progressData.improvement)} from baseline
                </Text>
              </View>
              
              <View style={styles.metricsGrid}>
                <View style={styles.metric}>
                  <Text style={styles.metricValue}>
                    {Math.round(progressData.weekly_data[progressData.weekly_data.length - 1]?.coverage || 0)}%
                  </Text>
                  <Text style={styles.metricLabel}>Coverage</Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricValue}>
                    {Math.round(progressData.weekly_data[progressData.weekly_data.length - 1]?.density || 0)}%
                  </Text>
                  <Text style={styles.metricLabel}>Density</Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricValue}>{progressData.total_weeks}</Text>
                  <Text style={styles.metricLabel}>Weeks Tracked</Text>
                </View>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.noDataContainer}>
            <Text style={styles.noDataTitle}>Start Your Journey</Text>
            <Text style={styles.noDataText}>
              Take your first weekly photo to begin tracking your beard growth progress.
            </Text>
            <TouchableOpacity style={styles.startButton} onPress={navigateToCamera}>
              <Text style={styles.startButtonText}>Take First Photo</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Current Recommendation */}
        {recommendation && (
          <View style={styles.recommendationContainer}>
            <Text style={styles.sectionTitle}>Current Recommendation</Text>
            <View style={[styles.recommendationCard, { borderColor: getTierColor(recommendation.tier) }]}>
              <View style={styles.recommendationHeader}>
                <View style={styles.tierBadge}>
                  <Text style={styles.tierIcon}>{getTierIcon(recommendation.tier)}</Text>
                  <Text style={[styles.tierText, { color: getTierColor(recommendation.tier) }]}>
                    {recommendation.tier.toUpperCase()} TIER
                  </Text>
                </View>
              </View>
              <Text style={styles.recommendationDescription}>{recommendation.description}</Text>
              <Text style={styles.recommendationReason}>{recommendation.reason}</Text>
            </View>
          </View>
        )}

        {/* Weekly Reminder */}
        <View style={styles.reminderContainer}>
          <View style={styles.reminderCard}>
            <View style={styles.reminderIcon}>
              <Text style={styles.reminderEmoji}>⏰</Text>
            </View>
            <View style={styles.reminderContent}>
              <Text style={styles.reminderTitle}>Weekly Reminder</Text>
              <Text style={styles.reminderText}>
                Don't forget to take your weekly photo for consistent progress tracking.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F23',
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 16,
    marginTop: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 24,
  },
  welcomeText: {
    fontSize: 16,
    color: '#9CA3AF',
  },
  nameText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1F1F37',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileIcon: {
    fontSize: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
    paddingHorizontal: 24,
  },
  quickActionsContainer: {
    marginBottom: 24,
  },
  quickActions: {
    paddingHorizontal: 24,
    gap: 12,
  },
  primaryAction: {
    backgroundColor: '#4F46E5',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryAction: {
    backgroundColor: '#1F1F37',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2D2D4A',
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionEmoji: {
    fontSize: 20,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  actionSubtitle: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  progressOverviewContainer: {
    marginBottom: 24,
  },
  progressCard: {
    backgroundColor: '#1F1F37',
    marginHorizontal: 24,
    padding: 20,
    borderRadius: 12,
  },
  bpiContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  bpiLabel: {
    fontSize: 14,
    color: '#9CA3AF',
    marginBottom: 8,
  },
  bpiScore: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#4F46E5',
    marginBottom: 4,
  },
  bpiImprovement: {
    fontSize: 14,
    color: '#10B981',
  },
  metricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  metric: {
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  noDataContainer: {
    backgroundColor: '#1F1F37',
    marginHorizontal: 24,
    padding: 32,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 24,
  },
  noDataTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  noDataText: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  startButton: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  recommendationContainer: {
    marginBottom: 24,
  },
  recommendationCard: {
    backgroundColor: '#1F1F37',
    marginHorizontal: 24,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
  },
  recommendationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tierIcon: {
    fontSize: 16,
  },
  tierText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  recommendationDescription: {
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 8,
    lineHeight: 24,
  },
  recommendationReason: {
    fontSize: 14,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  reminderContainer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  reminderCard: {
    backgroundColor: '#1F1F37',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  reminderIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#312E81',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  reminderEmoji: {
    fontSize: 16,
  },
  reminderContent: {
    flex: 1,
  },
  reminderTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  reminderText: {
    fontSize: 12,
    color: '#9CA3AF',
    lineHeight: 16,
  },
});