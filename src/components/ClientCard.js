import React from 'react';
import { StyleSheet } from 'react-native';
import { Image, Pressable, Text, View } from './AdaptiveUI';
import { normalizeClientPhotos } from '../services/clientPhotos';
import colors, { designTokens } from '../theme';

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
  card: { backgroundColor: colors.surface, borderRadius: designTokens.radii.card, padding: designTokens.spacing.md, marginBottom: designTokens.spacing.sm, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, ...designTokens.elevation.card },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.soft },
  avatarFallback: { justifyContent: 'center', alignItems: 'center' },
  initial: { color: colors.primary, fontWeight: '700', fontSize: 20 },
  info: { flex: 1, minWidth: 0, marginLeft: designTokens.spacing.md },
  name: { color: colors.ink, fontWeight: '800', fontSize: 17 },
  phone: { color: colors.muted, marginTop: 3, fontSize: 14 },
  history: { color: colors.primary, marginTop: 4, fontSize: 13 },
  countPill: { minWidth: 30, height: 30, borderRadius: designTokens.radii.pill, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  count: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  chevron: { color: colors.muted, fontSize: 22, paddingLeft: 6 },
});
