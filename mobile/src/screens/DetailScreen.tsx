import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { fetchCafeDetail } from '../api/cafes';
import type { CafeDetail, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Detail'>;

export default function DetailScreen({ route }: Props) {
  const { placeId } = route.params;
  const [cafe, setCafe] = useState<CafeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    fetchCafeDetail(placeId)
      .then(setCafe)
      .catch(() => setError('Could not load this cafe.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, [placeId]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error || !cafe) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error ?? 'Cafe not found.'}</Text>
        <Pressable onPress={load} style={styles.retryButton}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentInsetAdjustmentBehavior="automatic">
      {/* Photo display note: photo_refs are Google Places photo resource names,
          not direct image URLs. To actually render them, requests need to go
          through the backend (or a signed proxy) rather than hitting Google
          directly from the client with an exposed API key. Placeholder for now
          — see Handover.md. */}
      <View style={styles.header}>
        <Text style={styles.name}>{cafe.name}</Text>
        {cafe.score !== null && (
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreText}>{cafe.score.toFixed(1)}</Text>
          </View>
        )}
      </View>

      {cafe.blurb && <Text style={styles.blurb}>{cafe.blurb}</Text>}

      {cafe.address && <Text style={styles.address}>{cafe.address}</Text>}

      <View style={styles.metaRow}>
        {cafe.google_rating !== null && (
          <Text style={styles.metaText}>
            Google: {cafe.google_rating.toFixed(1)}★
            {cafe.google_review_count !== null ? ` (${cafe.google_review_count} reviews)` : ''}
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
    padding: 16,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  name: {
    fontSize: 24,
    fontWeight: '700',
    flex: 1,
    marginRight: 12,
  },
  scoreBadge: {
    backgroundColor: '#2e7d32',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  scoreText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 16,
  },
  blurb: {
    fontSize: 16,
    fontStyle: 'italic',
    color: '#444',
    marginBottom: 12,
  },
  address: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  metaRow: {
    marginTop: 8,
  },
  metaText: {
    fontSize: 14,
    color: '#888',
  },
  errorText: {
    color: '#c62828',
    marginBottom: 12,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#c62828',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  retryText: {
    color: 'white',
    fontWeight: '600',
  },
});
