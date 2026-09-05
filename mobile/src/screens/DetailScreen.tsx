import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image,
  ActivityIndicator, Pressable, Alert, Modal, FlatList,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useAuth } from '../context/AuthContext';
import {
  fetchCafeDetail, fetchCollections, addCafeToCollection,
  type CollectionOut,
} from '../api/cafes';
import { API_BASE_URL } from '../config';
import type { CafeDetail, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Detail'>;

export default function DetailScreen({ route }: Props) {
  const { placeId } = route.params;
  const { token, isLoggedIn } = useAuth();
  const [cafe, setCafe] = useState<CafeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [collections, setCollections] = useState<CollectionOut[]>([]);
  const [savingTo, setSavingTo] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    fetchCafeDetail(placeId)
      .then(setCafe)
      .catch(() => setError('Could not load this cafe.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, [placeId]);

  const handleSavePress = async () => {
    if (!token) {
      Alert.alert('Sign in required', 'Sign in to save cafes to your collections.');
      return;
    }
    try {
      const cols = await fetchCollections(token);
      setCollections(cols);
      setShowSaveModal(true);
    } catch (_e) {
      Alert.alert('Error', 'Could not load your collections');
    }
  };

  const handleAddToCollection = async (collectionId: string) => {
    if (!token) return;
    setSavingTo(collectionId);
    try {
      await addCafeToCollection(token, collectionId, placeId);
      setShowSaveModal(false);
      Alert.alert('Saved!', `Added to your collection.`);
    } catch (e: any) {
      if (e.message?.includes('409')) {
        Alert.alert('Already saved', 'This cafe is already in that collection.');
      } else {
        Alert.alert('Error', 'Could not save cafe');
      }
    } finally {
      setSavingTo(null);
    }
  };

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
      {cafe.photo_urls.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoScroll}>
          {cafe.photo_urls.map((url) => (
            <Image
              key={url}
              source={{ uri: `${API_BASE_URL}${url}` }}
              style={styles.photo}
              resizeMode="cover"
            />
          ))}
        </ScrollView>
      )}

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

      {isLoggedIn && (
        <Pressable style={styles.saveButton} onPress={handleSavePress}>
          <Text style={styles.saveButtonText}>🐸 Save to collection</Text>
        </Pressable>
      )}

      <Modal visible={showSaveModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Save to...</Text>
            {collections.length === 0 ? (
              <Text style={styles.modalEmpty}>No collections yet. Create one from the Saved tab first.</Text>
            ) : (
              <FlatList
                data={collections}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.collectionRow}
                    onPress={() => handleAddToCollection(item.id)}
                    disabled={savingTo === item.id}
                  >
                    <Text style={styles.collectionEmoji}>{item.emoji || '☕'}</Text>
                    <Text style={styles.collectionName}>{item.name}</Text>
                    {savingTo === item.id && <ActivityIndicator size="small" />}
                  </Pressable>
                )}
              />
            )}
            <Pressable
              style={styles.modalCancel}
              onPress={() => setShowSaveModal(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
    padding: 16,
  },
  photoScroll: {
    marginHorizontal: -16,
    marginBottom: 12,
  },
  photo: {
    width: 280,
    height: 200,
    marginLeft: 16,
    borderRadius: 12,
    backgroundColor: '#eee',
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
    backgroundColor: '#7EC882',
    borderRadius: 10,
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
  saveButton: {
    backgroundColor: '#7EC882',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 32,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
    maxHeight: '50%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2d2d2d',
    marginBottom: 16,
  },
  modalEmpty: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    marginVertical: 20,
  },
  collectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  collectionEmoji: { fontSize: 22, marginRight: 12 },
  collectionName: { fontSize: 16, color: '#333', flex: 1 },
  modalCancel: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 8,
  },
  modalCancelText: { fontSize: 16, color: '#888' },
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
