import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Icon, Image, Pressable, Text, View } from './AdaptiveUI';
import colors from '../theme';

export default function PhotoResultItem({ photo, variant = 'card', onPress, size }) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [photo.image]);

  if (variant === 'grid') {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Ver sessão: ${photo.title}`}
        style={[styles.gridItem, size ? { width: size, height: size } : null]}
      >
        {imageFailed ? (
          <View style={styles.gridFallback}>
            <Icon name="image-outline" size={25} color={colors.muted} />
            <Text style={styles.fallbackText} numberOfLines={2}>{photo.title || 'Foto indisponível'}</Text>
          </View>
        ) : (
          <Image
            source={{ uri: photo.image }}
            style={styles.gridImage}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        )}
        {photo.albumCount > 1 && (
          <View style={styles.albumBadge} accessibilityLabel={`${photo.albumCount} fotos neste álbum`}>
            <Icon name="copy-outline" size={13} color="#FFFFFF" />
            <Text style={styles.albumCount}>{photo.albumCount}</Text>
          </View>
        )}
      </Pressable>
    );
  }

  return (
    <View style={styles.card}>
      {imageFailed ? (
        <View style={styles.imageFallback}>
          <Icon name="image-outline" size={30} color={colors.muted} />
          <Text style={styles.fallbackText}>Foto indisponível</Text>
        </View>
      ) : (
        <Image source={{ uri: photo.image }} style={styles.image} onError={() => setImageFailed(true)} />
      )}
      <View style={styles.info}>
        <Text style={styles.title}>{photo.title}</Text>
        <Text style={styles.caption}>{photo.service} · {new Date(photo.date).toLocaleDateString('pt-BR')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gridItem: { aspectRatio: 1, marginBottom: 3, backgroundColor: colors.soft, overflow: 'hidden' },
  gridImage: { width: '100%', height: '100%' },
  gridFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8, backgroundColor: colors.soft },
  albumBadge: { position: 'absolute', top: 6, right: 6, minWidth: 28, height: 24, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 5, backgroundColor: 'rgba(25, 16, 20, 0.72)' },
  albumCount: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  imageFallback: { height: 180, alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: colors.soft },
  fallbackText: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden', marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  image: { width: '100%', height: 180, backgroundColor: colors.soft },
  info: { padding: 12 },
  title: { color: colors.ink, fontWeight: '700', fontSize: 16 },
  caption: { color: colors.muted, fontSize: 13, marginTop: 5 },
});
