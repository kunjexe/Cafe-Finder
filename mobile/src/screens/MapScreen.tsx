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

// One frog, four moods — score tells you everything at a glance.
const FROG_ECSTATIC = require('../assets/markers/frog_ecstatic.png'); // 9-10
const FROG_HAPPY = require('../assets/markers/frog_happy.png');       // 8
const FROG_MEH = require('../assets/markers/frog_meh.png');           // 6-7
const FROG_DEAD = require('../assets/markers/frog_dead.png');         // <6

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
  const [gotLocation, setGotLocation] = useState(false);
  const mapRef = useRef<MapView>(null);

  const loadCafes = useCallback(async (lat: number, lng: number) => {
    setLoading(true);
    setError(null);
    try {
      const results = await fetchNearbyCafes(lat, lng, 15);
      setCafes(results);
    } catch (e) {
      setError('Could not load cafes. Check that the backend is running and reachable.');
    } finally {
      setLoading(false);
    }
  }, []);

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
            setGotLocation(true);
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

  const handleRegionChangeComplete = (newRegion: Region) => {
    setRegion(newRegion);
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
