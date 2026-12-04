import React from 'react';
import { StyleSheet } from 'react-native';
import { Image, Pressable, Text, View } from './AdaptiveUI';
import colors from '../theme';

export default function PhotoResultItem({ photo, variant = 'card', onPress, size }) {
  if (variant === 'grid') {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Ver sessão: ${photo.title}`}
        style={[styles.gridItem, size ? { width: size, height: size } : null]}
      >
        <Image source={{ uri: photo.image }} style={styles.gridImage} resizeMode="cover" />
      </Pressable>
    );
  }

  return (
    <View style={styles.card}>
      <Image source={{ uri: photo.image }} style={styles.image} />
      <View style={styles.info}>
        <Text style={styles.title}>{photo.title}</Text>
        <Text style={styles.caption}>{photo.service} · {new Date(photo.date).toLocaleDateString('pt-BR')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gridItem: { width: '32%', aspectRatio: 1, marginBottom: 3, backgroundColor: colors.soft, overflow: 'hidden' },
  gridImage: { width: '100%', height: '100%' },
  card: { backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden', marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  image: { width: '100%', height: 180, backgroundColor: colors.soft },
  info: { padding: 12 },
  title: { color: colors.ink, fontWeight: '700', fontSize: 16 },
  caption: { color: colors.muted, fontSize: 13, marginTop: 5 },
});
