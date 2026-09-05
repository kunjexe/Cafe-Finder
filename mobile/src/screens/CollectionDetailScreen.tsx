import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, Alert, ActivityIndicator,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { fetchCollectionDetail, removeCafeFromCollection } from '../api/cafes';
import type { CafeSummary, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'CollectionDetail'>;

export default function CollectionDetailScreen({ route, navigation }: Props) {
  const { collectionId, name } = route.params;
  const { token } = useAuth();
  const [cafes, setCafes] = useState<CafeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await fetchCollectionDetail(token, collectionId);
      setCafes(data.cafes);
    } catch (_e) {
      Alert.alert('Error', 'Could not load collection');
    } finally {
      setLoading(false);
    }
  }, [token, collectionId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    navigation.setOptions({ title: name });
  }, [navigation, name]);

  const handleRemove = (placeId: string, cafeName: string) => {
    Alert.alert('Remove cafe', `Remove "${cafeName}" from this collection?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          if (!token) return;
          try {
            await removeCafeFromCollection(token, collectionId, placeId);
            await load();
          } catch (_e) {
            Alert.alert('Error', 'Could not remove cafe');
          }
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: CafeSummary }) => (
    <Pressable
      style={styles.card}
      onPress={() => navigation.navigate('Detail', { placeId: item.place_id })}
      onLongPress={() => handleRemove(item.place_id, item.name)}
    >
      <View style={styles.scoreBadge}>
        <Text style={styles.scoreText}>{item.score?.toFixed(1) ?? '?'}</Text>
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardName}>{item.name}</Text>
      </View>
    </Pressable>
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#7EC882" />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      data={cafes}
      keyExtractor={(item) => item.place_id}
      renderItem={renderItem}
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No cafes saved here yet</Text>
          <Text style={styles.emptySubtext}>Go to the map and save some cafes to this collection</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fafaf8' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  scoreBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#7EC882',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  scoreText: { color: 'white', fontWeight: '700', fontSize: 15 },
  cardContent: { flex: 1 },
  cardName: { fontSize: 16, fontWeight: '600', color: '#2d2d2d' },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#666' },
  emptySubtext: { fontSize: 14, color: '#aaa', marginTop: 4, textAlign: 'center' },
});
