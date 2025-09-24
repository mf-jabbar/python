import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Onboarding data
const BEARD_GOALS = [
  { id: 'fuller', label: 'Fuller Beard', description: 'Increase overall beard density and thickness' },
  { id: 'thicker', label: 'Thicker Hair', description: 'Strengthen and thicken individual beard hairs' },
  { id: 'fill_patches', label: 'Fill Patches', description: 'Target patchy areas for more even growth' },
];

const SKIN_TYPES = [
  { id: 'normal', label: 'Normal', description: 'Balanced, not too oily or dry' },
  { id: 'sensitive', label: 'Sensitive', description: 'Easily irritated, reactive to products' },
  { id: 'oily', label: 'Oily', description: 'Tends to produce excess oil' },
  { id: 'dry', label: 'Dry', description: 'Often feels tight or flaky' },
];

const COMMON_ALLERGIES = [
  'Fragrance', 'Alcohol', 'Sulfates', 'Parabens', 'Essential oils', 
  'Lanolin', 'Coconut oil', 'Tea tree oil', 'Minoxidil', 'None'
];

const SENSITIVITIES = [
  'Redness', 'Itching', 'Burning', 'Dryness', 'Breakouts', 
  'Flaking', 'Tightness', 'Stinging', 'None'
];

export default function OnboardingScreen() {
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    first_name: '',
    beard_goals: '',
    skin_type: '',
    allergies: [] as string[],
    sensitivities: [] as string[],
  });

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const userData = await AsyncStorage.getItem('user_data');
      if (userData) {
        const user = JSON.parse(userData);
        setFormData(prev => ({ ...prev, first_name: user.first_name || '' }));
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const handleMultiSelect = (field: 'allergies' | 'sensitivities', value: string) => {
    setFormData(prev => {
      const currentValues = prev[field];
      const isSelected = currentValues.includes(value);
      
      if (value === 'None') {
        return { ...prev, [field]: isSelected ? [] : ['None'] };
      }
      
      let newValues;
      if (isSelected) {
        newValues = currentValues.filter(item => item !== value);
      } else {
        newValues = [...currentValues.filter(item => item !== 'None'), value];
      }
      
      return { ...prev, [field]: newValues };
    });
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleComplete = async () => {
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('auth_token');
      
      const response = await fetch(`${API_BASE_URL}/api/user/profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          first_name: formData.first_name,
          beard_goals: formData.beard_goals,
          skin_type: formData.skin_type,
          allergies: formData.allergies,
          sensitivities: formData.sensitivities,
        }),
      });

      if (response.ok) {
        await AsyncStorage.setItem('onboarding_completed', 'true');
        router.replace('/onboarding/photos');
      } else {
        Alert.alert('Error', 'Failed to save profile. Please try again.');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
      console.error('Profile update error:', error);
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    // Step 1: Goals
    {
      title: `Welcome, ${formData.first_name}!`,
      subtitle: 'What are your beard growth goals?',
      content: (
        <View style={styles.optionsContainer}>
          {BEARD_GOALS.map((goal) => (
            <TouchableOpacity
              key={goal.id}
              style={[
                styles.optionCard,
                formData.beard_goals === goal.id && styles.optionCardSelected
              ]}
              onPress={() => setFormData({ ...formData, beard_goals: goal.id })}
            >
              <Text style={[
                styles.optionTitle,
                formData.beard_goals === goal.id && styles.optionTitleSelected
              ]}>
                {goal.label}
              </Text>
              <Text style={[
                styles.optionDescription,
                formData.beard_goals === goal.id && styles.optionDescriptionSelected
              ]}>
                {goal.description}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ),
      canContinue: !!formData.beard_goals,
    },
    // Step 2: Skin Type
    {
      title: 'Know Your Skin',
      subtitle: 'What\'s your skin type?',
      content: (
        <View style={styles.optionsContainer}>
          {SKIN_TYPES.map((type) => (
            <TouchableOpacity
              key={type.id}
              style={[
                styles.optionCard,
                formData.skin_type === type.id && styles.optionCardSelected
              ]}
              onPress={() => setFormData({ ...formData, skin_type: type.id })}
            >
              <Text style={[
                styles.optionTitle,
                formData.skin_type === type.id && styles.optionTitleSelected
              ]}>
                {type.label}
              </Text>
              <Text style={[
                styles.optionDescription,
                formData.skin_type === type.id && styles.optionDescriptionSelected
              ]}>
                {type.description}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ),
      canContinue: !!formData.skin_type,
    },
    // Step 3: Allergies
    {
      title: 'Safety First',
      subtitle: 'Any known allergies? (Select all that apply)',
      content: (
        <View style={styles.multiSelectContainer}>
          {COMMON_ALLERGIES.map((allergy) => (
            <TouchableOpacity
              key={allergy}
              style={[
                styles.multiSelectItem,
                formData.allergies.includes(allergy) && styles.multiSelectItemSelected
              ]}
              onPress={() => handleMultiSelect('allergies', allergy)}
            >
              <Text style={[
                styles.multiSelectText,
                formData.allergies.includes(allergy) && styles.multiSelectTextSelected
              ]}>
                {allergy}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ),
      canContinue: true,
    },
    // Step 4: Sensitivities
    {
      title: 'Skin Sensitivities',
      subtitle: 'Any skin sensitivities? (Select all that apply)',
      content: (
        <View style={styles.multiSelectContainer}>
          {SENSITIVITIES.map((sensitivity) => (
            <TouchableOpacity
              key={sensitivity}
              style={[
                styles.multiSelectItem,
                formData.sensitivities.includes(sensitivity) && styles.multiSelectItemSelected
              ]}
              onPress={() => handleMultiSelect('sensitivities', sensitivity)}
            >
              <Text style={[
                styles.multiSelectText,
                formData.sensitivities.includes(sensitivity) && styles.multiSelectTextSelected
              ]}>
                {sensitivity}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ),
      canContinue: true,
    },
  ];

  const currentStepData = steps[currentStep];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.content}>
        {/* Progress Indicator */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View 
              style={[
                styles.progressFill, 
                { width: `${((currentStep + 1) / steps.length) * 100}%` }
              ]} 
            />
          </View>
          <Text style={styles.progressText}>
            {currentStep + 1} of {steps.length}
          </Text>
        </View>

        {/* Content */}
        <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text style={styles.title}>{currentStepData.title}</Text>
            <Text style={styles.subtitle}>{currentStepData.subtitle}</Text>
          </View>

          {currentStepData.content}
        </ScrollView>

        {/* Navigation Buttons */}
        <View style={styles.navigationContainer}>
          {currentStep > 0 && (
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          )}
          
          <TouchableOpacity
            style={[
              styles.nextButton,
              (!currentStepData.canContinue || loading) && styles.buttonDisabled,
              currentStep === 0 && styles.nextButtonFull
            ]}
            onPress={handleNext}
            disabled={!currentStepData.canContinue || loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.nextButtonText}>
                {currentStep === steps.length - 1 ? 'Complete' : 'Next'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F23',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  progressContainer: {
    paddingVertical: 20,
  },
  progressBar: {
    height: 4,
    backgroundColor: '#2D2D4A',
    borderRadius: 2,
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4F46E5',
    borderRadius: 2,
  },
  progressText: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  scrollContent: {
    flex: 1,
  },
  header: {
    marginBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#9CA3AF',
    lineHeight: 24,
  },
  optionsContainer: {
    gap: 12,
  },
  optionCard: {
    backgroundColor: '#1F1F37',
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2D2D4A',
  },
  optionCardSelected: {
    borderColor: '#4F46E5',
    backgroundColor: '#312E81',
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  optionTitleSelected: {
    color: '#FFFFFF',
  },
  optionDescription: {
    fontSize: 14,
    color: '#9CA3AF',
    lineHeight: 20,
  },
  optionDescriptionSelected: {
    color: '#C7D2FE',
  },
  multiSelectContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  multiSelectItem: {
    backgroundColor: '#1F1F37',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#2D2D4A',
  },
  multiSelectItemSelected: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  multiSelectText: {
    fontSize: 14,
    color: '#FFFFFF',
  },
  multiSelectTextSelected: {
    color: '#FFFFFF',
  },
  navigationContainer: {
    flexDirection: 'row',
    paddingVertical: 24,
    gap: 12,
  },
  backButton: {
    flex: 1,
    backgroundColor: 'transparent',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#4F46E5',
  },
  backButtonText: {
    color: '#4F46E5',
    fontSize: 16,
    fontWeight: '600',
  },
  nextButton: {
    flex: 2,
    backgroundColor: '#4F46E5',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  nextButtonFull: {
    flex: 1,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});