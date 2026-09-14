import React, { useState } from 'react';
import { TouchableOpacity, Image, ActivityIndicator, Alert, Text } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { requestPresignedUrl, uploadToS3 } from '../../services/storageService';

interface Props {
  onUploaded: (publicUrl: string) => void;
  type: 'profile' | 'pond' | 'document';
  placeholder?: string;
  size?: number;
  className?: string;
}

export function ImageUploader({ onUploaded, type, placeholder, size = 120, className }: Props) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const pickAndUpload = async () => {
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
      Alert.alert('Upload failed', 'Could not upload image. Please try again.');
      setPreview(null);
    } finally {
      setUploading(false);
    }
  };

  return (
    <TouchableOpacity
      onPress={pickAndUpload}
      disabled={uploading}
      className={`items-center justify-center bg-gray-100 rounded-full ${className}`}
      style={{ width: size, height: size }}
    >
      {uploading ? (
        <ActivityIndicator color="#0EA5E9" />
      ) : preview ? (
        <Image source={{ uri: preview }} className="w-full h-full rounded-full" />
      ) : (
        <Text className="text-2xl opacity-40">📷</Text>
      )}
    </TouchableOpacity>
  );
}
