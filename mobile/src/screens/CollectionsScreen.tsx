import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, TextInput,
  Alert, ActivityIndicator, Modal,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import {
  fetchCollections, createCollection, deleteCollection,
  type CollectionOut,
} from '../api/cafes';
import type { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Collections'>;

export default function CollectionsScreen({ navigation }: Props) {
  const { token, user, logout } = useAuth();
  const [collections, setCollections] = useState<CollectionOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState('☕');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await fetchCollections(token);
      setCollections(data);
    } catch (_e) {
      Alert.alert('Error', 'Could not load collections');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  // Reload when coming back from CollectionDetail
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', load);
    return unsubscribe;
  }, [navigation, load]);

  const handleCreate = async () => {
    if (!token || !newName.trim()) return;
    try {
      await createCollection(token, newName.trim(), newEmoji || '☕');
      setNewName('');
      setNewEmoji('☕');
      setShowCreateModal(false);
      await load();
    } catch (_e) {
      Alert.alert('Error', 'Could not create collection');
    }
  };

  const handleDelete = (id: string, name: string) => {
    Alert.alert('Delete collection', `Remove "${name}" and all its saved cafes?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!token) return;
          try {
            await deleteCollection(token, id);
            await load();
          } catch (_e) {
            Alert.alert('Error', 'Could not delete collection');
          }
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: CollectionOut }) => (
    <Pressable
      style={styles.card}
      onPress={() => navigation.navigate('CollectionDetail', { collectionId: item.id, name: item.name })}
      onLongPress={() => handleDelete(item.id, item.name)}
    >
      <Text style={styles.cardEmoji}>{item.emoji || '☕'}</Text>
      <View style={styles.cardContent}>
        <Text style={styles.cardName}>{item.name}</Text>
        <Text style={styles.cardCount}>
          {item.cafe_count} {item.cafe_count === 1 ? 'cafe' : 'cafes'}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hey {user?.name?.split(' ')[0] || 'there'} 🐸</Text>
          <Text style={styles.headerSubtitle}>Your cafe collections</Text>
        </View>
        <Pressable onPress={logout} style={styles.logoutButton}>
          <Text style={styles.logoutText}>Sign out</Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#7EC882" style={styles.loader} />
      ) : (
        <FlatList
          data={collections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>📋</Text>
              <Text style={styles.emptyText}>No collections yet</Text>
              <Text style={styles.emptySubtext}>Tap + to create your first list</Text>
            </View>
          }
        />
      )}

      <Pressable style={styles.fab} onPress={() => setShowCreateModal(true)}>
        <Text style={styles.fabText}>+</Text>
      </Pressable>

      <Modal visible={showCreateModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>New collection</Text>
            <TextInput
              style={styles.input}
              placeholder="Collection name"
              placeholderTextColor="#aaa"
              value={newName}
              onChangeText={setNewName}
              autoFocus
            />
            <TextInput
              style={[styles.input, styles.emojiInput]}
              placeholder="Emoji"
              placeholderTextColor="#aaa"
              value={newEmoji}
              onChangeText={setNewEmoji}
              maxLength={2}
            />
            <View style={styles.modalButtons}>
              <Pressable
                style={styles.modalCancel}
                onPress={() => { setShowCreateModal(false); setNewName(''); }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalCreate, !newName.trim() && styles.modalCreateDisabled]}
                onPress={handleCreate}
                disabled={!newName.trim()}
              >
                <Text style={styles.modalCreateText}>Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fafaf8' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  greeting: { fontSize: 22, fontWeight: '700', color: '#2d2d2d' },
  headerSubtitle: { fontSize: 14, color: '#888', marginTop: 2 },
  logoutButton: { paddingVertical: 6, paddingHorizontal: 12 },
  logoutText: { fontSize: 14, color: '#c43e2e' },
  loader: { marginTop: 40 },
  list: { padding: 16, paddingBottom: 100 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardEmoji: { fontSize: 28, marginRight: 14 },
  cardContent: { flex: 1 },
  cardName: { fontSize: 17, fontWeight: '600', color: '#2d2d2d' },
  cardCount: { fontSize: 13, color: '#999', marginTop: 2 },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyEmoji: { fontSize: 40, marginBottom: 12 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#666' },
  emptySubtext: { fontSize: 14, color: '#aaa', marginTop: 4 },
  fab: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#7EC882',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 6,
  },
  fabText: { fontSize: 28, color: 'white', fontWeight: '300', marginTop: -2 },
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
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#2d2d2d', marginBottom: 16 },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 10,
    color: '#333',
  },
  emojiInput: { width: 80 },
  modalButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  modalCancel: { paddingVertical: 10, paddingHorizontal: 16 },
  modalCancelText: { fontSize: 16, color: '#888' },
  modalCreate: {
    backgroundColor: '#7EC882',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  modalCreateDisabled: { opacity: 0.5 },
  modalCreateText: { fontSize: 16, fontWeight: '600', color: 'white' },
});
