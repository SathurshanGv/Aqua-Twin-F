import React, { useState } from 'react';
import { TouchableOpacity, Image, ActivityIndicator, Platform, Text, StyleSheet } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { requestPresignedUrl, uploadToS3 } from '../../services/storageService';
import { showAlert } from '../../utils/alert';
import { Colors, BorderRadius } from '../../constants/theme';

interface Props {
  onUploaded: (publicUrl: string) => void;
  type: 'profile' | 'pond' | 'document';
  placeholder?: string;
  size?: number;
  style?: object;
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.gray100,
    borderRadius: BorderRadius.full,
    borderWidth: 3,
    borderColor: Colors.primary,
  },
  preview: {
    width: '100%',
    height: '100%',
    borderRadius: BorderRadius.full,
  },
  placeholder: {
    fontSize: 24,
    opacity: 0.4,
  },
});

export function ImageUploader({ onUploaded, type, placeholder, size = 120, style }: Props) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const pickAndUpload = async () => {
    if (Platform.OS === 'web') {
      showAlert('Not supported', 'Image upload is not available in the web build.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) return;

    const asset = result.assets[0];
    const fileName = asset.fileName || `image-${Date.now()}.jpg`;
    const contentType = asset.mimeType || 'image/jpeg';

    setUploading(true);
    setPreview(asset.uri);

    try {
      const { uploadUrl, publicUrl } = await requestPresignedUrl(type, fileName, contentType);
      await uploadToS3(uploadUrl, asset.uri, contentType);
      onUploaded(publicUrl);
    } catch (err) {
      showAlert('Upload failed', 'Could not upload image. Please try again.');
      setPreview(null);
    } finally {
      setUploading(false);
    }
  };

  return (
    <TouchableOpacity
      onPress={pickAndUpload}
      disabled={uploading}
      style={[styles.button, { width: size, height: size }, style]}
    >
      {uploading ? (
        <ActivityIndicator color={Colors.primary} />
      ) : preview ? (
        <Image source={{ uri: preview }} style={styles.preview} />
      ) : (
        <Text style={styles.placeholder}>{placeholder ?? '📷'}</Text>
      )}
    </TouchableOpacity>
  );
}
