import axios from 'axios';
import { API_BASE_URL } from '@env';
import { getAuthToken } from '../api/axiosInstance';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function requestPresignedUrl(
  type: 'profile' | 'pond' | 'document',
  fileName: string,
  contentType: string
): Promise<{ uploadUrl: string; key: string; publicUrl: string }> {
  const response = await api.post('/upload/presign', { type, fileName, contentType });
  return response.data.data;
}

export async function uploadToS3(presignedUrl: string, fileUri: string, contentType: string): Promise<void> {
  const formData = new FormData();
  const file = {
    uri: fileUri,
    type: contentType,
    name: 'file',
  };
  // @ts-ignore
  formData.append('file', file);

  await axios.put(presignedUrl, formData, {
    headers: {
      'Content-Type': contentType,
    },
  });
}
