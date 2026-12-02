import React, { useMemo, useState } from 'react';
import { Modal, StyleSheet } from 'react-native';
import { ActivityIndicator, FlatList, Icon as Ionicons, Image, Pressable, SafeAreaView, Text, View } from '../components/AdaptiveUI';
import ClientEditModal from '../components/ClientEditModal';
import EmptyState from '../components/EmptyState';
import PhotoResultItem from '../components/PhotoResultItem';
import { useSalon } from '../services/SalonContext';
import { normalizeClientPhotos } from '../services/clientPhotos';
import { pickClientPhoto } from '../services/photoPicker';
import colors from '../theme';

function Metric({ value, label }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function ServiceRow({ service }) {
  return (
    <View style={styles.serviceRow}>
      <View style={styles.serviceIcon}><Ionicons name="checkmark" size={16} color={colors.primary} /></View>
      <View style={styles.serviceInfo}>
        <Text style={styles.serviceName}>{service.name}</Text>
        <Text style={styles.serviceDate}>{new Date(service.completedAt).toLocaleDateString('pt-BR')}</Text>
      </View>
    </View>
  );
}

export default function ClientDetailScreen({ route }) {
  const { clients, services, preferences, addClientPhoto, updateClient } = useSalon();
  const [activeTab, setActiveTab] = useState('results');
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(null);
  const [editVisible, setEditVisible] = useState(false);
  const [photoSource, setPhotoSource] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const client = clients.find((item) => item.id === route.params?.clientId)
    || route.params?.client;
  const photos = normalizeClientPhotos(client?.photos, client?.id)
    .sort((a, b) => {
      const firstDate = Date.parse(b.date);
      const secondDate = Date.parse(a.date);
      return (Number.isFinite(firstDate) ? firstDate : 0) - (Number.isFinite(secondDate) ? secondDate : 0);
    });
  const selectedPhoto = selectedPhotoIndex === null ? null : photos[selectedPhotoIndex];
  const clientServices = useMemo(() => services
    .filter((item) => item.clientId === client?.id)
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt)), [services, client?.id]);

  const addPhoto = async (source) => {
    setPhotoSource(source);
    setPhotoError('');
    try {
      const photo = await pickClientPhoto(source);
      if (photo) {
        await addClientPhoto(client.id, photo);
        setActiveTab('results');
      }
    } catch (error) {
      setPhotoError(error.message || 'Não foi possível adicionar a foto. Tente novamente.');
    } finally {
      setPhotoSource(null);
    }
  };

  if (!client) {
    return <EmptyState title="Cliente não encontrada" message="Volte à lista e selecione uma cliente." />;
  }

  const items = activeTab === 'results' ? photos : clientServices;
  const movePhoto = (direction) => {
    setSelectedPhotoIndex((current) => current === null || photos.length < 2
      ? current
      : (current + direction + photos.length) % photos.length);
  };

  return (
    <>
      <FlatList
        key={activeTab}
        style={styles.screen}
        contentContainerStyle={styles.content}
        data={items}
        numColumns={activeTab === 'results' ? 3 : 1}
        keyExtractor={(item) => item.id}
        columnWrapperStyle={activeTab === 'results' ? styles.gridRow : undefined}
        ListHeaderComponent={(
          <View>
            <View style={styles.profile}>
              <View style={styles.profileTop}>
                {client.avatar
                  ? <Image source={{ uri: client.avatar }} style={styles.avatar} />
                  : <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.initial}>{client.name[0]}</Text></View>}
                <View style={styles.metrics}>
                  <Metric value={photos.length} label="Resultados" />
                  <Metric value={clientServices.length} label="Serviços" />
                </View>
              </View>
              <Text style={styles.name}>{client.name}</Text>
              {!!client.notes && <Text style={styles.bio}>{client.notes}</Text>}
              {preferences.showClientPhone && !!client.phone && <Text style={styles.contact}>{client.phone}</Text>}
              {!!client.email && <Text style={styles.contact}>{client.email}</Text>}
              <Pressable onPress={() => setEditVisible(true)} style={styles.editClientButton} accessibilityRole="button">
                <Ionicons name="create-outline" size={18} color={colors.primary} />
                <Text style={styles.editClientText}>Editar dados e observações</Text>
              </Pressable>
            </View>
            <View style={styles.segment}>
              <Pressable
                onPress={() => setActiveTab('results')}
                style={[styles.segmentButton, activeTab === 'results' && styles.segmentSelected]}
              >
                <Ionicons name="grid-outline" size={14} color={activeTab === 'results' ? '#FFFFFF' : colors.muted} />
                <Text style={[styles.segmentText, activeTab === 'results' && styles.segmentTextSelected]}>Resultados</Text>
              </Pressable>
              <Pressable
                onPress={() => setActiveTab('services')}
                style={[styles.segmentButton, activeTab === 'services' && styles.segmentSelected]}
              >
                <Ionicons name="time-outline" size={14} color={activeTab === 'services' ? '#FFFFFF' : colors.muted} />
                <Text style={[styles.segmentText, activeTab === 'services' && styles.segmentTextSelected]}>Serviços</Text>
              </Pressable>
            </View>
            {activeTab === 'results' && (
              <View style={styles.photoControls}>
                <View style={styles.photoButtons}>
                  <Pressable
                    onPress={() => addPhoto('camera')}
                    disabled={Boolean(photoSource)}
                    style={[styles.photoButton, styles.cameraButton, photoSource && styles.disabledButton]}
                    accessibilityRole="button"
                    accessibilityLabel="Tirar foto do resultado"
                  >
                    {photoSource === 'camera'
                      ? <ActivityIndicator color="#FFFFFF" />
                      : <Ionicons name="camera-outline" size={19} color="#FFFFFF" />}
                    <Text style={styles.cameraButtonText}>Tirar foto</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => addPhoto('gallery')}
                    disabled={Boolean(photoSource)}
                    style={[styles.photoButton, styles.galleryButton, photoSource && styles.disabledButton]}
                    accessibilityRole="button"
                    accessibilityLabel="Escolher foto da galeria"
                  >
                    {photoSource === 'gallery'
                      ? <ActivityIndicator color={colors.primary} />
                      : <Ionicons name="images-outline" size={19} color={colors.primary} />}
                    <Text style={styles.galleryButtonText}>Galeria</Text>
                  </Pressable>
                </View>
                {!!photoSource && (
                  <Text style={styles.uploadingText}>
                    {photoSource === 'camera' ? 'Abrindo câmera e salvando a foto...' : 'Abrindo galeria e salvando a foto...'}
                  </Text>
                )}
                {!!photoError && <Text accessibilityRole="alert" style={styles.photoError}>{photoError}</Text>}
              </View>
            )}
          </View>
        )}
        renderItem={({ item }) => activeTab === 'results'
          ? <PhotoResultItem photo={item} variant="grid" onPress={() => setSelectedPhotoIndex(photos.findIndex((photo) => photo.id === item.id))} />
          : <ServiceRow service={item} />}
        ListEmptyComponent={(
          <EmptyState
            compact
            title={activeTab === 'results' ? 'Ainda sem resultados' : 'Ainda sem serviços'}
            message={activeTab === 'results' ? 'As fotos das sessões aparecerão aqui.' : 'Os atendimentos concluídos aparecerão aqui.'}
          />
        )}
      />
      <Modal
        visible={selectedPhotoIndex !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedPhotoIndex(null)}
      >
        <View style={styles.modalBackdrop}>
          <SafeAreaView style={styles.modalContent} edges={['top', 'bottom']}>
            <Pressable
              onPress={() => setSelectedPhotoIndex(null)}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Fechar detalhes da sessão"
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </Pressable>
            {!!selectedPhoto && (
              <>
                <View style={styles.carousel}>
                  <Pressable
                    onPress={() => movePhoto(-1)}
                    disabled={photos.length < 2}
                    style={[styles.carouselButton, photos.length < 2 && styles.carouselDisabled]}
                    accessibilityRole="button"
                    accessibilityLabel="Foto anterior"
                  >
                    <Ionicons name="chevron-back" size={25} color="#FFFFFF" />
                  </Pressable>
                  <Image source={{ uri: selectedPhoto.image }} style={styles.modalImage} resizeMode="contain" />
                  <Pressable
                    onPress={() => movePhoto(1)}
                    disabled={photos.length < 2}
                    style={[styles.carouselButton, photos.length < 2 && styles.carouselDisabled]}
                    accessibilityRole="button"
                    accessibilityLabel="Próxima foto"
                  >
                    <Ionicons name="chevron-forward" size={25} color="#FFFFFF" />
                  </Pressable>
                </View>
                <View style={styles.sessionDetails}>
                  <Text style={styles.photoCounter}>{selectedPhotoIndex + 1} de {photos.length} resultados</Text>
                  <Text style={styles.sessionTitle}>{selectedPhoto.title}</Text>
                  <Text style={styles.sessionMeta}>{selectedPhoto.service}</Text>
                  <Text style={styles.sessionMeta}>{new Date(selectedPhoto.date).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
                </View>
              </>
            )}
          </SafeAreaView>
        </View>
      </Modal>
      <ClientEditModal
        visible={editVisible}
        client={client}
        onClose={() => setEditVisible(false)}
        onSave={(changes) => updateClient(client.id, changes)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 20, flexGrow: 1 },
  profile: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 13, marginBottom: 10 },
  profileTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.soft },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.primary, fontWeight: '700', fontSize: 30 },
  metrics: { flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 10 },
  metric: { alignItems: 'center', minWidth: 75 },
  metricValue: { color: colors.ink, fontSize: 22, fontWeight: '800' },
  metricLabel: { color: colors.muted, fontSize: 13, marginTop: 3 },
  name: { color: colors.ink, fontWeight: '800', fontSize: 20 },
  bio: { color: colors.ink, fontSize: 15, lineHeight: 22, marginTop: 5 },
  contact: { color: colors.muted, fontSize: 13, marginTop: 4 },
  editClientButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 42, borderRadius: 10, backgroundColor: colors.soft, marginTop: 11 },
  editClientText: { color: colors.primaryDark, fontSize: 14, fontWeight: '700' },
  segment: { flexDirection: 'row', padding: 3, borderRadius: 11, backgroundColor: '#EAE1DF', marginBottom: 10 },
  segmentButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 10, borderRadius: 9 },
  segmentSelected: { backgroundColor: colors.primaryDark },
  segmentText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  segmentTextSelected: { color: '#FFFFFF' },
  photoControls: { marginBottom: 10 },
  photoButtons: { flexDirection: 'row', gap: 8 },
  photoButton: { flex: 1, minHeight: 43, borderRadius: 11, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 },
  cameraButton: { backgroundColor: colors.primary },
  galleryButton: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },
  cameraButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  galleryButtonText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  disabledButton: { opacity: 0.6 },
  uploadingText: { color: colors.muted, fontSize: 13, marginTop: 7 },
  photoError: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 9, padding: 10, marginTop: 7, fontSize: 14, lineHeight: 20 },
  gridRow: { justifyContent: 'space-between' },
  serviceRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 10, marginBottom: 7 },
  serviceIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.soft, justifyContent: 'center', alignItems: 'center', marginRight: 9 },
  serviceInfo: { flex: 1 },
  serviceName: { color: colors.ink, fontWeight: '700', fontSize: 16 },
  serviceDate: { color: colors.muted, fontSize: 13, marginTop: 3 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(25, 16, 20, 0.96)' },
  modalContent: { flex: 1, justifyContent: 'center', paddingHorizontal: 16 },
  closeButton: { alignSelf: 'flex-end', width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  carousel: { height: '64%', flexDirection: 'row', alignItems: 'center' },
  carouselButton: { width: 42, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.17)' },
  carouselDisabled: { opacity: 0.35 },
  modalImage: { flex: 1, height: '100%' },
  sessionDetails: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 15, marginTop: 12 },
  photoCounter: { color: colors.primary, fontSize: 13, fontWeight: '800', marginBottom: 5 },
  sessionTitle: { color: colors.ink, fontWeight: '800', fontSize: 20 },
  sessionMeta: { color: colors.muted, fontSize: 15, marginTop: 7 },
});
