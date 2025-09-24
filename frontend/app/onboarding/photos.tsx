import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  Dimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Camera, CameraType } from 'expo-camera';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { width } = Dimensions.get('window');

const PHOTO_TYPES = [
  {
    id: 'baseline_front',
    title: 'Front View',
    description: 'Face the camera directly, chin slightly raised',
    guide: 'Look straight ahead with good lighting on your face',
    completed: false,
  },
  {
    id: 'baseline_left',
    title: 'Left Profile',
    description: 'Turn your head 90° to the left',
    guide: 'Show the full left side of your beard area',
    completed: false,
  },
  {
    id: 'baseline_right',
    title: 'Right Profile',
    description: 'Turn your head 90° to the right',
    guide: 'Show the full right side of your beard area',
    completed: false,
  },
];

export default function BaselinePhotosScreen() {
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [photos, setPhotos] = useState(PHOTO_TYPES);
  const [loading, setLoading] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const cameraRef = useRef<Camera>(null);

  useEffect(() => {
    requestPermissions();
  }, []);

  const requestPermissions = async () => {
    const cameraPermission = await Camera.requestCameraPermissionsAsync();
    const mediaLibraryPermission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    setHasPermission(
      cameraPermission.status === 'granted' && 
      mediaLibraryPermission.status === 'granted'
    );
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
      const currentPhotoType = photos[currentPhotoIndex];

      const response = await fetch(`${API_BASE_URL}/api/photos/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          image_data: `data:image/jpeg;base64,${base64Image}`,
          photo_type: currentPhotoType.id,
          week_number: 0, // Baseline photos
        }),
      });

      if (response.ok) {
        const result = await response.json();
        
        // Mark current photo as completed
        const updatedPhotos = [...photos];
        updatedPhotos[currentPhotoIndex] = {
          ...updatedPhotos[currentPhotoIndex],
          completed: true,
        };
        setPhotos(updatedPhotos);

        // Move to next photo or finish
        if (currentPhotoIndex < photos.length - 1) {
          setCurrentPhotoIndex(currentPhotoIndex + 1);
        } else {
          // All photos completed
          handleComplete();
        }
      } else {
        Alert.alert('Error', 'Failed to upload photo. Please try again.');
      }
    } catch (error) {
      console.error('Upload error:', error);
      Alert.alert('Error', 'Network error. Please try again.');
    }
  };

  const handleComplete = () => {
    Alert.alert(
      'Baseline Photos Complete!',
      'Great job! Your baseline photos have been captured and analyzed. You can now start your weekly tracking journey.',
      [
        {
          text: 'Continue to Dashboard',
          onPress: () => router.replace('/dashboard'),
        }
      ]
    );
  };

  const skipPhoto = () => {
    if (currentPhotoIndex < photos.length - 1) {
      setCurrentPhotoIndex(currentPhotoIndex + 1);
    } else {
      router.replace('/dashboard');
    }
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
            We need access to your camera to take baseline photos for beard tracking.
          </Text>
          <TouchableOpacity style={styles.permissionButton} onPress={requestPermissions}>
            <Text style={styles.permissionButtonText}>Grant Permission</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.skipButton} onPress={() => router.replace('/dashboard')}>
            <Text style={styles.skipButtonText}>Skip for now</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const currentPhoto = photos[currentPhotoIndex];
  const completedCount = photos.filter(p => p.completed).length;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Baseline Photos</Text>
          <Text style={styles.subtitle}>
            Capture your starting point for accurate progress tracking
          </Text>
          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>
              {completedCount} of {photos.length} photos captured
            </Text>
          </View>
        </View>

        {/* Photo Instructions */}
        <View style={styles.instructionsContainer}>
          <View style={styles.photoTypeHeader}>
            <Text style={styles.photoTypeTitle}>{currentPhoto.title}</Text>
            <Text style={styles.photoTypeDescription}>{currentPhoto.description}</Text>
          </View>
          
          <View style={styles.guideContainer}>
            <Text style={styles.guideText}>{currentPhoto.guide}</Text>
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
                  Ensure good lighting and clear visibility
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
            <Text style={styles.galleryButtonText}>📷 Gallery</Text>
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
            style={styles.skipButton} 
            onPress={skipPhoto}
            disabled={loading}
          >
            <Text style={styles.skipButtonText}>Skip</Text>
          </TouchableOpacity>
        </View>

        {/* Photo Progress Indicators */}
        <View style={styles.photoIndicators}>
          {photos.map((photo, index) => (
            <View
              key={photo.id}
              style={[
                styles.indicator,
                index === currentPhotoIndex && styles.indicatorActive,
                photo.completed && styles.indicatorCompleted,
              ]}
            />
          ))}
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
  header: {
    paddingTop: 20,
    paddingBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    lineHeight: 20,
    marginBottom: 16,
  },
  progressContainer: {
    backgroundColor: '#1F1F37',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  progressText: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '500',
  },
  instructionsContainer: {
    backgroundColor: '#1F1F37',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  photoTypeHeader: {
    marginBottom: 8,
  },
  photoTypeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  photoTypeDescription: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  guideContainer: {
    backgroundColor: '#312E81',
    padding: 12,
    borderRadius: 8,
  },
  guideText: {
    fontSize: 12,
    color: '#C7D2FE',
    textAlign: 'center',
  },
  cameraContainer: {
    flex: 1,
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
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  galleryButton: {
    backgroundColor: '#1F1F37',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2D2D4A',
  },
  galleryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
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
  skipButton: {
    backgroundColor: 'transparent',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },
  skipButtonText: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '500',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  photoIndicators: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingBottom: 20,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2D2D4A',
  },
  indicatorActive: {
    backgroundColor: '#4F46E5',
  },
  indicatorCompleted: {
    backgroundColor: '#10B981',
  },
});