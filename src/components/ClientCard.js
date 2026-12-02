import React from 'react';
import { StyleSheet } from 'react-native';
import { Image, Pressable, Text, View } from './AdaptiveUI';
import { normalizeClientPhotos } from '../services/clientPhotos';
import colors from '../theme';

export default function ClientCard({ client, onPress, showPhone = true }) {
  const photoCount = normalizeClientPhotos(client.photos, client.id).length;
  return (
    <Pressable onPress={onPress} style={styles.card}>
      {client.avatar
        ? <Image source={{ uri: client.avatar }} style={styles.avatar} />
        : <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.initial}>{client.name[0]}</Text></View>}
      <View style={styles.info}>
        <Text style={styles.name}>{client.name}</Text>
        {showPhone && !!client.phone && <Text style={styles.phone}>{client.phone}</Text>}
        <Text style={styles.history}>{photoCount} fotos no histórico</Text>
      </View>
      <View style={styles.countPill}><Text style={styles.count}>{photoCount}</Text></View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 11, marginBottom: 8, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.soft },
  avatarFallback: { justifyContent: 'center', alignItems: 'center' },
  initial: { color: colors.primary, fontWeight: '700', fontSize: 20 },
  info: { flex: 1, marginLeft: 11 },
  name: { color: colors.ink, fontWeight: '700', fontSize: 17 },
  phone: { color: colors.muted, marginTop: 3, fontSize: 14 },
  history: { color: colors.primary, marginTop: 4, fontSize: 13 },
  countPill: { minWidth: 28, height: 28, borderRadius: 14, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  count: { color: colors.primaryDark, fontWeight: '700', fontSize: 13 },
  chevron: { color: colors.muted, fontSize: 22, paddingLeft: 6 },
});
