import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { MediaDetailScreen } from '@/components/MediaDetailScreen';

export default function TVDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const resolvedId = Array.isArray(id) ? id[0] : id || '0';
  return <MediaDetailScreen mediaType="tv" id={resolvedId} />;
}
