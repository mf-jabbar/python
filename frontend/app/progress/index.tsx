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
  Dimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { width } = Dimensions.get('window');

interface WeeklyData {
  week: number;
  bpi_score: number;
  coverage: number;
  density: number;
  irritation: number;
  date: string;
}

interface ProgressData {
  baseline_bpi: number;
  current_bpi: number;
  improvement: number;
  total_weeks: number;
  weekly_data: WeeklyData[];
}

export default function ProgressScreen() {
  const [progressData, setProgressData] = useState<ProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMetric, setSelectedMetric] = useState<'bpi_score' | 'coverage' | 'density' | 'irritation'>('bpi_score');

  useEffect(() => {
    loadProgressData();
  }, []);

  const loadProgressData = async () => {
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
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadProgressData();
    setRefreshing(false);
  };

  const goBack = () => {
    router.back();
  };

  const getMetricLabel = (metric: string) => {
    switch (metric) {
      case 'bpi_score': return 'BPI Score';
      case 'coverage': return 'Coverage %';
      case 'density': return 'Density %';
      case 'irritation': return 'Irritation %';
      default: return metric;
    }
  };

  const getMetricColor = (metric: string) => {
    switch (metric) {
      case 'bpi_score': return '#4F46E5';
      case 'coverage': return '#10B981';
      case 'density': return '#F59E0B';
      case 'irritation': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const renderSimpleChart = (data: WeeklyData[], metric: keyof WeeklyData) => {
    if (!data || data.length === 0) return null;

    const values = data.map(d => Number(d[metric]));
    const maxValue = Math.max(...values);
    const minValue = Math.min(...values);
    const range = maxValue - minValue || 1;

    return (
      <View style={styles.chartContainer}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>{getMetricLabel(metric)}</Text>
          <Text style={styles.chartValue}>
            {Math.round(values[values.length - 1])}
            {metric === 'coverage' || metric === 'density' || metric === 'irritation' ? '%' : ''}
          </Text>
        </View>
        
        <View style={styles.chart}>
          <View style={styles.chartArea}>
            {data.map((item, index) => {
              const value = Number(item[metric]);
              const height = ((value - minValue) / range) * 100;
              const isLast = index === data.length - 1;
              
              return (
                <View key={index} style={styles.chartBar}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: `${Math.max(height, 5)}%`,
                        backgroundColor: isLast 
                          ? getMetricColor(metric) 
                          : `${getMetricColor(metric)}80`,
                      }
                    ]}
                  />
                  <Text style={styles.barLabel}>W{item.week}</Text>
                </View>
              );
            })}
          </View>
        </View>
        
        <View style={styles.chartStats}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Min</Text>
            <Text style={styles.statValue}>{Math.round(minValue)}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Max</Text>
            <Text style={styles.statValue}>{Math.round(maxValue)}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Avg</Text>
            <Text style={styles.statValue}>
              {Math.round(values.reduce((a, b) => a + b, 0) / values.length)}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Loading progress data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!progressData || progressData.weekly_data.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={goBack}>
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Progress</Text>
        </View>
        
        <View style={styles.noDataContainer}>
          <Text style={styles.noDataTitle}>No Progress Data</Text>
          <Text style={styles.noDataText}>
            Start tracking your beard growth by taking weekly photos.
          </Text>
          <TouchableOpacity 
            style={styles.startButton} 
            onPress={() => router.push('/camera')}
          >
            <Text style={styles.startButtonText}>Take First Photo</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const latestData = progressData.weekly_data[progressData.weekly_data.length - 1];
  const improvement = progressData.current_bpi - progressData.baseline_bpi;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={goBack}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Progress</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={handleRefresh} 
            tintColor="#4F46E5" 
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Summary Cards */}
        <View style={styles.summaryContainer}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Current BPI</Text>
            <Text style={styles.summaryValue}>{Math.round(progressData.current_bpi)}</Text>
            <Text style={[
              styles.summaryChange,
              { color: improvement >= 0 ? '#10B981' : '#EF4444' }
            ]}>
              {improvement >= 0 ? '+' : ''}{Math.round(improvement)} from baseline
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Weeks Tracked</Text>
            <Text style={styles.summaryValue}>{progressData.total_weeks}</Text>
            <Text style={styles.summaryChange}>
              {progressData.weekly_data.length} photos taken
            </Text>
          </View>
        </View>

        {/* Current Metrics */}
        <View style={styles.currentMetricsContainer}>
          <Text style={styles.sectionTitle}>Current Week Metrics</Text>
          <View style={styles.metricsGrid}>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>{Math.round(latestData.coverage)}%</Text>
              <Text style={styles.metricLabel}>Coverage</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>{Math.round(latestData.density)}%</Text>
              <Text style={styles.metricLabel}>Density</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>{Math.round(latestData.irritation)}%</Text>
              <Text style={styles.metricLabel}>Irritation</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>{Math.round(latestData.bpi_score)}</Text>
              <Text style={styles.metricLabel}>BPI Score</Text>
            </View>
          </View>
        </View>

        {/* Metric Selection */}
        <View style={styles.metricSelectionContainer}>
          <Text style={styles.sectionTitle}>Progress Charts</Text>
          <View style={styles.metricButtons}>
            {(['bpi_score', 'coverage', 'density', 'irritation'] as const).map((metric) => (
              <TouchableOpacity
                key={metric}
                style={[
                  styles.metricButton,
                  selectedMetric === metric && {
                    backgroundColor: getMetricColor(metric),
                  }
                ]}
                onPress={() => setSelectedMetric(metric)}
              >
                <Text style={[
                  styles.metricButtonText,
                  selectedMetric === metric && styles.metricButtonTextActive
                ]}>
                  {getMetricLabel(metric)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Chart */}
        {renderSimpleChart(progressData.weekly_data, selectedMetric)}

        {/* Weekly Data List */}
        <View style={styles.weeklyDataContainer}>
          <Text style={styles.sectionTitle}>Weekly History</Text>
          {progressData.weekly_data.slice().reverse().map((weekData) => (
            <View key={weekData.week} style={styles.weekDataCard}>
              <View style={styles.weekDataHeader}>
                <Text style={styles.weekDataTitle}>Week {weekData.week}</Text>
                <Text style={styles.weekDataDate}>
                  {new Date(weekData.date).toLocaleDateString()}
                </Text>
              </View>
              <View style={styles.weekDataMetrics}>
                <View style={styles.weekDataMetric}>
                  <Text style={styles.weekDataLabel}>BPI</Text>
                  <Text style={styles.weekDataValue}>{Math.round(weekData.bpi_score)}</Text>
                </View>
                <View style={styles.weekDataMetric}>
                  <Text style={styles.weekDataLabel}>Coverage</Text>
                  <Text style={styles.weekDataValue}>{Math.round(weekData.coverage)}%</Text>
                </View>
                <View style={styles.weekDataMetric}>
                  <Text style={styles.weekDataLabel}>Density</Text>
                  <Text style={styles.weekDataValue}>{Math.round(weekData.density)}%</Text>
                </View>
                <View style={styles.weekDataMetric}>
                  <Text style={styles.weekDataLabel}>Irritation</Text>
                  <Text style={styles.weekDataValue}>{Math.round(weekData.irritation)}%</Text>
                </View>
              </View>
            </View>
          ))}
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
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: {
    marginRight: 16,
    padding: 8,
  },
  backButtonText: {
    fontSize: 24,
    color: '#4F46E5',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  noDataContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  noDataTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  noDataText: {
    fontSize: 16,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  startButton: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  summaryContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    gap: 12,
    marginBottom: 24,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#1F1F37',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#9CA3AF',
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  summaryChange: {
    fontSize: 12,
    fontWeight: '500',
  },
  currentMetricsContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
    paddingHorizontal: 24,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 24,
    gap: 12,
  },
  metricCard: {
    flex: 1,
    minWidth: (width - 60) / 2,
    backgroundColor: '#1F1F37',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  metricSelectionContainer: {
    marginBottom: 16,
  },
  metricButtons: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    gap: 8,
  },
  metricButton: {
    flex: 1,
    backgroundColor: '#1F1F37',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  metricButtonText: {
    fontSize: 12,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  metricButtonTextActive: {
    color: '#FFFFFF',
  },
  chartContainer: {
    backgroundColor: '#1F1F37',
    marginHorizontal: 24,
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  chartValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4F46E5',
  },
  chart: {
    height: 120,
    marginBottom: 16,
  },
  chartArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
  },
  chartBar: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    width: 20,
    marginBottom: 8,
    borderRadius: 2,
  },
  barLabel: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 4,
  },
  chartStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  statValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  weeklyDataContainer: {
    marginBottom: 24,
  },
  weekDataCard: {
    backgroundColor: '#1F1F37',
    marginHorizontal: 24,
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
  },
  weekDataHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  weekDataTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  weekDataDate: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  weekDataMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  weekDataMetric: {
    alignItems: 'center',
  },
  weekDataLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 2,
  },
  weekDataValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});