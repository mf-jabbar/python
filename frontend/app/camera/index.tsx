import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Camera, CameraType } from 'expo-camera';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { width } = Dimensions.get('window');

export default function WeeklyCameraScreen() {
  const [loading, setLoading] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [currentWeek, setCurrentWeek] = useState(1);
  const cameraRef = useRef<Camera>(null);

  useEffect(() => {
    requestPermissions();
    loadWeekNumber();
  }, []);

  const requestPermissions = async () => {
    const cameraPermission = await Camera.requestCameraPermissionsAsync();
    const mediaLibraryPermission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    setHasPermission(
      cameraPermission.status === 'granted' && 
      mediaLibraryPermission.status === 'granted'
    );
  };

  const loadWeekNumber = async () => {
    try {
      const token = await AsyncStorage.getItem('auth_token');
      const response = await fetch(`${API_BASE_URL}/api/progress`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.weekly_data && data.weekly_data.length > 0) {
          const maxWeek = Math.max(...data.weekly_data.map((d: any) => d.week));
          setCurrentWeek(maxWeek + 1);
        }
      }
    } catch (error) {
      console.error('Error loading week number:', error);
    }
  };

  const takePhoto = async () => {
    if (!cameraRef.current || !cameraReady) return;

    try {
      setLoading(true);
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: true,
        exif: false,
      });

      if (photo.base64) {
        await uploadPhoto(photo.base64);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const selectFromGallery = async () => {
    try {
      setLoading(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        await uploadPhoto(result.assets[0].base64);
      }
    } catch (error) {
      console.error('Error selecting photo:', error);
      Alert.alert('Error', 'Failed to select photo. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const uploadPhoto = async (base64Image: string) => {
    try {
      const token = await AsyncStorage.getItem('auth_token');

      const response = await fetch(`${API_BASE_URL}/api/photos/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          image_data: `data:image/jpeg;base64,${base64Image}`,
          photo_type: 'weekly',
          week_number: currentWeek,
        }),
      });

      const result = await response.json();

      if (response.ok) {
        Alert.alert(
          'Photo Uploaded Successfully!',
          `Week ${currentWeek} photo has been analyzed. Check your progress in the dashboard.`,
          [
            {
              text: 'View Results',
              onPress: () => router.push('/progress'),
            },
            {
              text: 'Back to Dashboard',
              onPress: () => router.back(),
            }
          ]
        );
      } else {
        Alert.alert('Upload Failed', result.detail || 'Failed to upload photo. Please try again.');
      }
    } catch (error) {
      console.error('Upload error:', error);
      Alert.alert('Error', 'Network error. Please try again.');
    }
  };

  const goBack = () => {
    router.back();
  };

  if (hasPermission === null) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Requesting camera permissions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (hasPermission === false) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.permissionContainer}>
          <Text style={styles.permissionTitle}>Camera Permission Required</Text>
          <Text style={styles.permissionText}>
            We need access to your camera to take weekly progress photos.
          </Text>
          <TouchableOpacity style={styles.permissionButton} onPress={requestPermissions}>
            <Text style={styles.permissionButtonText}>Grant Permission</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.skipButton} onPress={goBack}>
            <Text style={styles.skipButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={goBack}>
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={styles.title}>Week {currentWeek} Photo</Text>
            <Text style={styles.subtitle}>Track your weekly progress</Text>
          </View>
        </View>

        {/* Instructions */}
        <View style={styles.instructionsContainer}>
          <View style={styles.instructionCard}>
            <Text style={styles.instructionTitle}>📸 Photo Tips</Text>
            <Text style={styles.instructionText}>
              • Use consistent lighting (natural light preferred){'\n'}
              • Face the camera directly{'\n'}
              • Keep the same angle as your baseline photos{'\n'}
              • Ensure your beard area is clearly visible
            </Text>
          </View>
        </View>

        {/* Camera View */}
        <View style={styles.cameraContainer}>
          <Camera
            ref={cameraRef}
            style={styles.camera}
            type={CameraType.front}
            onCameraReady={() => setCameraReady(true)}
          >
            <View style={styles.cameraOverlay}>
              {/* Face Guide Outline */}
              <View style={styles.faceGuide} />
              
              {/* Camera Instructions Overlay */}
              <View style={styles.overlayInstructions}>
                <Text style={styles.overlayText}>
                  Position your face within the guide
                </Text>
                <Text style={styles.overlaySubtext}>
                  Match your baseline photo positioning
                </Text>
              </View>
            </View>
          </Camera>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionContainer}>
          <TouchableOpacity 
            style={styles.galleryButton} 
            onPress={selectFromGallery}
            disabled={loading}
          >
            <Text style={styles.galleryButtonText}>📷</Text>
            <Text style={styles.galleryButtonLabel}>Gallery</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.captureButton, loading && styles.buttonDisabled]} 
            onPress={takePhoto}
            disabled={loading || !cameraReady}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <View style={styles.captureButtonInner} />
            )}
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.switchButton} 
            onPress={() => {}}
            disabled={loading}
          >
            <Text style={styles.switchButtonText}>🔄</Text>
            <Text style={styles.switchButtonLabel}>Flip</Text>
          </TouchableOpacity>
        </View>

        {/* Progress Indicator */}
        <View style={styles.progressContainer}>
          <View style={styles.weekBadge}>
            <Text style={styles.weekBadgeText}>Week {currentWeek}</Text>
          </View>
          <Text style={styles.progressText}>
            Your beard growth journey continues
          </Text>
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
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 16,
    textAlign: 'center',
  },
  permissionText: {
    fontSize: 16,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  permissionButton: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  permissionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  skipButton: {
    backgroundColor: 'transparent',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  skipButtonText: {
    color: '#6B7280',
    fontSize: 16,
    fontWeight: '500',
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
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 2,
  },
  instructionsContainer: {
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  instructionCard: {
    backgroundColor: '#1F1F37',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2D2D4A',
  },
  instructionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  instructionText: {
    fontSize: 12,
    color: '#9CA3AF',
    lineHeight: 18,
  },
  cameraContainer: {
    flex: 1,
    marginHorizontal: 24,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1F1F37',
    marginBottom: 20,
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 40,
  },
  faceGuide: {
    width: width * 0.6,
    height: width * 0.8,
    borderWidth: 2,
    borderColor: '#4F46E5',
    borderRadius: width * 0.3,
    backgroundColor: 'transparent',
  },
  overlayInstructions: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  overlayText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  overlaySubtext: {
    color: '#9CA3AF',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  actionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 40,
    marginBottom: 20,
  },
  galleryButton: {
    alignItems: 'center',
    padding: 8,
  },
  galleryButtonText: {
    fontSize: 24,
    marginBottom: 4,
  },
  galleryButtonLabel: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#4F46E5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
  },
  switchButton: {
    alignItems: 'center',
    padding: 8,
  },
  switchButtonText: {
    fontSize: 24,
    marginBottom: 4,
  },
  switchButtonLabel: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  progressContainer: {
    alignItems: 'center',
    paddingBottom: 32,
  },
  weekBadge: {
    backgroundColor: '#312E81',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 8,
  },
  weekBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#C7D2FE',
  },
  progressText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
});