import React, { useMemo, useState } from 'react';
import { Modal, Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { ActivityIndicator, FlatList, Icon as Ionicons, Image, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from '../components/AdaptiveUI';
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
  const { clients, services, preferences, addClientPhoto, deleteClientPhoto, updateClientPhotoService, updateClient } = useSalon();
  const [activeTab, setActiveTab] = useState('results');
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(null);
  const [editVisible, setEditVisible] = useState(false);
  const [photoSource, setPhotoSource] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const [photoAction, setPhotoAction] = useState(null);
  const [photoActionError, setPhotoActionError] = useState('');
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [editingService, setEditingService] = useState(false);
  const [serviceDraft, setServiceDraft] = useState('');
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const client = clients.find((item) => item.id === route.params?.clientId)
    || route.params?.client;
  const carouselHeight = Math.min(420, Math.max(220, windowHeight * 0.42));
  const photoSize = (windowWidth - 28 - 6) / 3;
  const photos = normalizeClientPhotos(client?.photos, client?.id)
    .sort((a, b) => {
      const firstDate = Date.parse(b.date);
      const secondDate = Date.parse(a.date);
      return (Number.isFinite(firstDate) ? firstDate : 0) - (Number.isFinite(secondDate) ? secondDate : 0);
    });
  const photoRows = [];
  for (let index = 0; index < photos.length; index += 3) {
    photoRows.push(photos.slice(index, index + 3));
  }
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

  const closePhotoViewer = () => {
    if (photoAction) return;
    setSelectedPhotoIndex(null);
    setDeleteConfirmVisible(false);
    setEditingService(false);
    setPhotoActionError('');
  };

  const savePhotoService = async () => {
    if (!selectedPhoto) return;
    const serviceName = serviceDraft.trim();
    if (!serviceName) {
      setPhotoActionError('Informe o serviço associado à foto.');
      return;
    }

    setPhotoAction('service');
    setPhotoActionError('');
    try {
      await updateClientPhotoService(client.id, selectedPhoto.id, serviceName);
      setEditingService(false);
    } catch (error) {
      setPhotoActionError(error.message || 'Não foi possível salvar o serviço da foto.');
    } finally {
      setPhotoAction(null);
    }
  };

  const confirmDeletePhoto = async () => {
    if (!selectedPhoto || selectedPhotoIndex === null) return;
    const deletedIndex = selectedPhotoIndex;
    setPhotoAction('delete');
    setPhotoActionError('');
    try {
      await deleteClientPhoto(client.id, selectedPhoto.id);
      setDeleteConfirmVisible(false);
      setEditingService(false);
      setSelectedPhotoIndex(photos.length > 1 ? Math.min(deletedIndex, photos.length - 2) : null);
    } catch (error) {
      setPhotoActionError(error.message || 'Não foi possível excluir a foto.');
    } finally {
      setPhotoAction(null);
    }
  };

  if (!client) {
    return <EmptyState title="Cliente não encontrada" message="Volte à lista e selecione uma cliente." />;
  }

  const items = activeTab === 'results' ? photoRows : clientServices;
  const movePhoto = (direction) => {
    setSelectedPhotoIndex((current) => current === null || photos.length < 2 || editingService || photoAction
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
        keyExtractor={(item) => activeTab === 'results' ? item[0].id : item.id}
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
          ? (
            <View style={styles.gridRow}>
              {item.map((photo) => (
                <PhotoResultItem
                  key={photo.id}
                  photo={photo}
                  size={photoSize}
                  variant="grid"
                  onPress={() => setSelectedPhotoIndex(photos.findIndex((itemPhoto) => itemPhoto.id === photo.id))}
                />
              ))}
            </View>
          )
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
        onRequestClose={closePhotoViewer}
      >
        <View style={styles.modalBackdrop}>
          <SafeAreaView style={styles.modalContent} edges={['top', 'bottom']}>
            <KeyboardAvoidingView
              style={styles.photoKeyboard}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
            <ScrollView contentContainerStyle={styles.modalScrollContent} keyboardShouldPersistTaps="handled">
              <Pressable
                onPress={closePhotoViewer}
                disabled={Boolean(photoAction)}
                style={styles.closeButton}
                accessibilityRole="button"
                accessibilityLabel="Fechar visualização da foto"
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </Pressable>
              {deleteConfirmVisible && selectedPhoto ? (
                <View style={styles.confirmCard} accessibilityRole="alert">
                  <Text style={styles.confirmTitle}>Apagar esta foto?</Text>
                  <Text style={styles.confirmMessage}>A foto será removida do histórico desta cliente.</Text>
                  {!!photoActionError && <Text accessibilityRole="alert" style={styles.photoActionError}>{photoActionError}</Text>}
                  <View style={styles.confirmButtons}>
                    <Pressable
                      onPress={() => {
                        setDeleteConfirmVisible(false);
                        setPhotoActionError('');
                      }}
                      disabled={Boolean(photoAction)}
                      style={[styles.actionButton, styles.cancelButton, photoAction && styles.disabledButton]}
                      accessibilityRole="button"
                    >
                      <Text style={styles.cancelButtonText}>Cancelar</Text>
                    </Pressable>
                    <Pressable
                      onPress={confirmDeletePhoto}
                      disabled={Boolean(photoAction)}
                      style={[styles.actionButton, styles.deleteButton, photoAction && styles.disabledButton]}
                      accessibilityRole="button"
                      accessibilityLabel="Confirmar exclusão da foto"
                    >
                      {photoAction === 'delete'
                        ? <ActivityIndicator color={colors.background} />
                        : <Ionicons name="trash-outline" size={17} color={colors.background} />}
                      <Text style={styles.deleteButtonText}>{photoAction === 'delete' ? 'Apagando...' : 'Apagar foto'}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : selectedPhoto && (
                <>
                  <View style={[styles.carousel, { height: carouselHeight }]}>
                    <Pressable
                      onPress={() => movePhoto(-1)}
                      disabled={photos.length < 2 || editingService || Boolean(photoAction)}
                      style={[styles.carouselButton, (photos.length < 2 || editingService || photoAction) && styles.carouselDisabled]}
                      accessibilityRole="button"
                      accessibilityLabel="Foto anterior"
                    >
                      <Ionicons name="chevron-back" size={25} color="#FFFFFF" />
                    </Pressable>
                    <Image source={{ uri: selectedPhoto.image }} style={styles.modalImage} resizeMode="contain" />
                    <Pressable
                      onPress={() => movePhoto(1)}
                      disabled={photos.length < 2 || editingService || Boolean(photoAction)}
                      style={[styles.carouselButton, (photos.length < 2 || editingService || photoAction) && styles.carouselDisabled]}
                      accessibilityRole="button"
                      accessibilityLabel="Próxima foto"
                    >
                      <Ionicons name="chevron-forward" size={25} color="#FFFFFF" />
                    </Pressable>
                  </View>
                  <View style={styles.sessionDetails}>
                    <Text style={styles.photoCounter}>{selectedPhotoIndex + 1} de {photos.length} resultados</Text>
                    <Text style={styles.sessionTitle}>{selectedPhoto.title}</Text>
                    <Text style={styles.sessionMeta}>
                      Serviço: {selectedPhoto.service || 'Não definido'}
                    </Text>
                    <Text style={styles.sessionMeta}>{new Date(selectedPhoto.date).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
                    {editingService ? (
                      <>
                        <TextInput
                          value={serviceDraft}
                          onChangeText={setServiceDraft}
                          style={styles.serviceInput}
                          placeholder="Ex.: Corte, coloração, escova"
                          placeholderTextColor={colors.muted}
                          maxLength={80}
                          returnKeyType="done"
                          accessibilityLabel="Serviço associado à foto"
                        />
                        <View style={styles.photoActionButtons}>
                          <Pressable
                            onPress={() => {
                              setEditingService(false);
                              setPhotoActionError('');
                            }}
                            disabled={Boolean(photoAction)}
                            style={[styles.actionButton, styles.cancelButton, photoAction && styles.disabledButton]}
                            accessibilityRole="button"
                          >
                            <Text style={styles.cancelButtonText}>Cancelar</Text>
                          </Pressable>
                          <Pressable
                            onPress={savePhotoService}
                            disabled={Boolean(photoAction)}
                            style={[styles.actionButton, styles.saveButton, photoAction && styles.disabledButton]}
                            accessibilityRole="button"
                            accessibilityLabel="Salvar serviço associado"
                          >
                            {photoAction === 'service'
                              ? <ActivityIndicator color="#FFFFFF" />
                              : <Ionicons name="checkmark" size={18} color="#FFFFFF" />}
                            <Text style={styles.saveButtonText}>{photoAction === 'service' ? 'Salvando...' : 'Salvar'}</Text>
                          </Pressable>
                        </View>
                      </>
                    ) : (
                      <View style={styles.photoActionButtons}>
                        <Pressable
                          onPress={() => {
                            setServiceDraft(selectedPhoto.service || '');
                            setEditingService(true);
                            setPhotoActionError('');
                          }}
                          disabled={Boolean(photoAction)}
                          style={[styles.actionButton, styles.saveButton, photoAction && styles.disabledButton]}
                          accessibilityRole="button"
                          accessibilityLabel="Editar serviço associado à foto"
                        >
                          <Ionicons name="create-outline" size={17} color="#FFFFFF" />
                          <Text style={styles.saveButtonText}>Editar serviço</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setDeleteConfirmVisible(true);
                            setPhotoActionError('');
                          }}
                          disabled={Boolean(photoAction)}
                          style={[styles.actionButton, styles.deleteButton, photoAction && styles.disabledButton]}
                          accessibilityRole="button"
                          accessibilityLabel="Apagar foto do histórico"
                        >
                          <Ionicons name="trash-outline" size={17} color={colors.background} />
                          <Text style={styles.deleteButtonText}>Apagar foto</Text>
                        </Pressable>
                      </View>
                    )}
                    {!!photoActionError && <Text accessibilityRole="alert" style={styles.photoActionError}>{photoActionError}</Text>}
                  </View>
                </>
              )}
            </ScrollView>
            </KeyboardAvoidingView>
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
  cameraButton: { backgroundColor: colors.primaryDark },
  galleryButton: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },
  cameraButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  galleryButtonText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  disabledButton: { opacity: 0.6 },
  uploadingText: { color: colors.muted, fontSize: 13, marginTop: 7 },
  photoError: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 9, padding: 10, marginTop: 7, fontSize: 14, lineHeight: 20 },
  gridRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 3 },
  serviceRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 10, marginBottom: 7 },
  serviceIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.soft, justifyContent: 'center', alignItems: 'center', marginRight: 9 },
  serviceInfo: { flex: 1 },
  serviceName: { color: colors.ink, fontWeight: '700', fontSize: 16 },
  serviceDate: { color: colors.muted, fontSize: 13, marginTop: 3 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(25, 16, 20, 0.96)' },
  modalContent: { flex: 1, paddingHorizontal: 16 },
  photoKeyboard: { flex: 1 },
  modalScrollContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: 10 },
  closeButton: { alignSelf: 'flex-end', width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  carousel: { minHeight: 220, flexDirection: 'row', alignItems: 'center' },
  carouselButton: { width: 42, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.17)' },
  carouselDisabled: { opacity: 0.35 },
  modalImage: { flex: 1, height: '100%' },
  sessionDetails: { backgroundColor: colors.surface, borderRadius: 14, padding: 15, marginTop: 12 },
  photoCounter: { color: colors.primary, fontSize: 13, fontWeight: '800', marginBottom: 5 },
  sessionTitle: { color: colors.ink, fontWeight: '800', fontSize: 20 },
  sessionMeta: { color: colors.muted, fontSize: 15, marginTop: 7 },
  photoActionButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  actionButton: { flex: 1, minWidth: 112, minHeight: 48, borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  saveButton: { backgroundColor: colors.primaryDark },
  saveButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  deleteButton: { backgroundColor: colors.danger },
  deleteButtonText: { color: colors.background, fontSize: 14, fontWeight: '700' },
  cancelButton: { backgroundColor: colors.soft, borderWidth: 1, borderColor: colors.border },
  cancelButtonText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  serviceInput: { minHeight: 46, borderRadius: 10, borderWidth: 1, borderColor: colors.border, color: colors.ink, backgroundColor: colors.background, paddingHorizontal: 12, marginTop: 10, fontSize: 15 },
  photoActionError: { color: colors.danger, fontSize: 13, marginTop: 8 },
  confirmCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 18 },
  confirmTitle: { color: colors.ink, fontWeight: '800', fontSize: 20 },
  confirmMessage: { color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 8 },
  confirmButtons: { flexDirection: 'row', gap: 8, marginTop: 18 },
});
