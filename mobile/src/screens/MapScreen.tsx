import React, { useCallback, useEffect, useState, useRef } from 'react';
import {
  StyleSheet, View, Text, Image, ActivityIndicator, Pressable,
  PermissionsAndroid, Platform,
} from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import Geolocation from '@react-native-community/geolocation';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { fetchNearbyCafes } from '../api/cafes';
import { DEFAULT_REGION } from '../config';
import type { CafeSummary, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Map'>;

const FROG_ECSTATIC = require('../assets/markers/frog_ecstatic.png');
const FROG_HAPPY = require('../assets/markers/frog_happy.png');
const FROG_MEH = require('../assets/markers/frog_meh.png');
const FROG_DEAD = require('../assets/markers/frog_dead.png');

function markerForScore(score: number | null) {
  if (score === null) return { image: FROG_MEH, size: 32 };
  if (score >= 9) return { image: FROG_ECSTATIC, size: 42 };
  if (score >= 8) return { image: FROG_HAPPY, size: 38 };
  if (score >= 6) return { image: FROG_MEH, size: 34 };
  return { image: FROG_DEAD, size: 30 };
}

export default function MapScreen({ navigation }: Props) {
  const [cafes, setCafes] = useState<CafeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [lastFetchedRegion, setLastFetchedRegion] = useState<{lat: number; lng: number} | null>(null);
  const [showSearchButton, setShowSearchButton] = useState(false);
  const mapRef = useRef<MapView>(null);

  const loadCafes = useCallback(async (lat: number, lng: number) => {
    setLoading(true);
    setError(null);
    try {
      const results = await fetchNearbyCafes(lat, lng, 15);
      setCafes(results);
      setLastFetchedRegion({ lat, lng });
      setShowSearchButton(false);
    } catch (e) {
      setError('Could not load cafes. Check that the backend is running and reachable.');
    } finally {
      setLoading(false);
    }
  }, []);

  // On first load: try GPS, fall back to Berlin center
  useEffect(() => {
    const requestLocation = async () => {
      try {
        if (Platform.OS === 'android') {
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          );
          if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
            loadCafes(DEFAULT_REGION.latitude, DEFAULT_REGION.longitude);
            return;
          }
        }

        Geolocation.getCurrentPosition(
          (position) => {
            const { latitude, longitude } = position.coords;
            const userRegion: Region = {
              latitude,
              longitude,
              latitudeDelta: 0.05,
              longitudeDelta: 0.05,
            };
            setRegion(userRegion);
            mapRef.current?.animateToRegion(userRegion, 500);
            loadCafes(latitude, longitude);
          },
          (_geoError) => {
            loadCafes(DEFAULT_REGION.latitude, DEFAULT_REGION.longitude);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
        );
      } catch (_e) {
        loadCafes(DEFAULT_REGION.latitude, DEFAULT_REGION.longitude);
      }
    };

    requestLocation();
  }, [loadCafes]);

  // When the user pans/zooms, check if they've moved far enough to warrant re-fetching
  const handleRegionChangeComplete = (newRegion: Region) => {
    setRegion(newRegion);

    if (lastFetchedRegion) {
      const latDiff = Math.abs(newRegion.latitude - lastFetchedRegion.lat);
      const lngDiff = Math.abs(newRegion.longitude - lastFetchedRegion.lng);
      // Show "Search this area" if panned more than ~5km
      if (latDiff > 0.04 || lngDiff > 0.06) {
        setShowSearchButton(true);
      }
    }
  };

  const handleSearchThisArea = () => {
    loadCafes(region.latitude, region.longitude);
  };

  const handleJumpToBerlin = () => {
    const berlinRegion: Region = {
      latitude: 52.52,
      longitude: 13.405,
      latitudeDelta: 0.15,
      longitudeDelta: 0.15,
    };
    mapRef.current?.animateToRegion(berlinRegion, 800);
    loadCafes(52.52, 13.405);
  };

  const handleRetry = () => {
    loadCafes(region.latitude, region.longitude);
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={DEFAULT_REGION}
        mapType="mutedStandard"
        showsUserLocation={true}
        showsMyLocationButton={true}
        showsPointsOfInterest={false}
        showsBuildings={false}
        showsTraffic={false}
        onRegionChangeComplete={handleRegionChangeComplete}
      >
        {cafes.map((cafe) => {
          const { image, size } = markerForScore(cafe.score);
          return (
            <Marker
              key={cafe.place_id}
              coordinate={{ latitude: cafe.lat, longitude: cafe.lng }}
              title={cafe.name}
              description={cafe.score !== null ? `Score: ${cafe.score.toFixed(1)}` : undefined}
              onCalloutPress={() => navigation.navigate('Detail', { placeId: cafe.place_id })}
            >
              <Image source={image} style={{ width: size, height: size }} resizeMode="contain" />
            </Marker>
          );
        })}
      </MapView>

      {/* Search this area — appears after panning significantly */}
      {showSearchButton && !loading && (
        <Pressable style={styles.searchButton} onPress={handleSearchThisArea}>
          <Text style={styles.searchButtonText}>Search this area</Text>
        </Pressable>
      )}

      {/* Jump to Berlin — shown when no cafes found (user is outside Berlin) */}
      {!loading && cafes.length === 0 && !error && (
        <View style={styles.noCafesCard}>
          <Text style={styles.noCafesText}>No cafes scored in this area yet</Text>
          <Pressable style={styles.berlinButton} onPress={handleJumpToBerlin}>
            <Text style={styles.berlinButtonText}>🐸 Jump to Berlin</Text>
          </Pressable>
        </View>
      )}

      {loading && (
        <View style={styles.overlay} pointerEvents="none">
          <ActivityIndicator size="large" color="#7EC882" />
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
  searchButton: {
    position: 'absolute',
    top: 16,
    alignSelf: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  searchButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#7EC882',
  },
  noCafesCard: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  noCafesText: {
    fontSize: 15,
    color: '#888',
    marginBottom: 12,
  },
  berlinButton: {
    backgroundColor: '#7EC882',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  berlinButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  errorBanner: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    backgroundColor: '#fef9f0',
    borderColor: '#e8a817',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorText: {
    color: '#8a6d00',
    flex: 1,
    marginRight: 8,
    fontSize: 13,
  },
  retryButton: {
    backgroundColor: '#7EC882',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  retryText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 13,
  },
});
