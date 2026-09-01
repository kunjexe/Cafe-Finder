import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, Text, ActivityIndicator, Pressable } from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { fetchNearbyCafes } from '../api/cafes';
import { DEFAULT_REGION } from '../config';
import type { CafeSummary, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Map'>;

// Pin color by score — quick visual signal without needing to tap every pin.
function colorForScore(score: number | null): string {
  if (score === null) return '#999999';
  if (score >= 8) return '#2e7d32'; // strong green — the standouts
  if (score >= 6) return '#f9a825'; // amber — decent
  return '#c62828'; // red — lower scoring
}

export default function MapScreen({ navigation }: Props) {
  const [cafes, setCafes] = useState<CafeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);

  const loadCafes = useCallback(async (lat: number, lng: number) => {
    setLoading(true);
    setError(null);
    try {
      // radius_km chosen generously relative to the current region so panning
      // a bit doesn't immediately show an empty map; refine once real usage
      // patterns are known.
      const results = await fetchNearbyCafes(lat, lng, 8);
      setCafes(results);
    } catch (e) {
      setError('Could not load cafes. Check that the backend is running and reachable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCafes(DEFAULT_REGION.latitude, DEFAULT_REGION.longitude);
  }, [loadCafes]);

  const handleRegionChangeComplete = (newRegion: Region) => {
    setRegion(newRegion);
  };

  const handleRetry = () => {
    loadCafes(region.latitude, region.longitude);
  };

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={DEFAULT_REGION}
        onRegionChangeComplete={handleRegionChangeComplete}
      >
        {cafes.map((cafe) => (
          <Marker
            key={cafe.place_id}
            coordinate={{ latitude: cafe.lat, longitude: cafe.lng }}
            pinColor={colorForScore(cafe.score)}
            title={cafe.name}
            description={cafe.score !== null ? `Score: ${cafe.score.toFixed(1)}` : undefined}
            onCalloutPress={() => navigation.navigate('Detail', { placeId: cafe.place_id })}
          />
        ))}
      </MapView>

      {loading && (
        <View style={styles.overlay} pointerEvents="none">
          <ActivityIndicator size="large" />
        </View>
      )}

      {error && !loading && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={handleRetry} style={styles.retryButton}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorBanner: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    backgroundColor: '#fff3f3',
    borderColor: '#c62828',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorText: {
    color: '#c62828',
    flex: 1,
    marginRight: 8,
  },
  retryButton: {
    backgroundColor: '#c62828',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  retryText: {
    color: 'white',
    fontWeight: '600',
  },
});
