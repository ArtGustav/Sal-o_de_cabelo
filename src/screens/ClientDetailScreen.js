import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Platform, Share, StyleSheet, useWindowDimensions } from 'react-native';
import { ActivityIndicator, FlatList, Icon as Ionicons, Image, KeyboardAvoidingView, Pressable, SafeAreaView, ScrollView, Text, View } from '../components/AdaptiveUI';
import ClientAvatar from '../components/ClientAvatar';
import ClientEditModal from '../components/ClientEditModal';
import ClientServiceModal from '../components/ClientServiceModal';
import EmptyState from '../components/EmptyState';
import PhotoResultItem from '../components/PhotoResultItem';
import StatusBadge from '../components/StatusBadge';
import { useSalon } from '../services/SalonContext';
import { normalizeClientPhotos } from '../services/clientPhotos';
import { formatCurrency } from '../services/currency';
import { pickClientAvatar, pickClientPhotos, savePhotoToDevice, sharePhotoFile } from '../services/photoPicker';
import colors, { designTokens } from '../theme';

function Metric({ value, label }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function formatBirthday(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function ServiceRow({ entry, client, onOpen, onEdit, onReopen, onDelete, busy }) {
  const date = new Date(entry.date);
  const details = [
    entry.amount != null ? `Valor ${formatCurrency(entry.amount)}` : '',
    entry.amountPaid != null ? `Pago ${formatCurrency(entry.amountPaid)}` : '',
    entry.durationMinutes ? `${entry.durationMinutes} min` : '',
    entry.paymentMethod || '',
  ].filter(Boolean).join(' · ');
  return (
    <View style={styles.serviceRow}>
      <Pressable onPress={onOpen} style={styles.serviceMain} accessibilityRole="button">
        <View style={styles.serviceTopRow}>
          <ClientAvatar client={client} name={client?.name} size={36} />
          <View style={styles.serviceHeadingCopy}>
            <Text style={styles.serviceName} numberOfLines={1}>{entry.name || 'Serviço'}</Text>
            <Text style={styles.serviceClient} numberOfLines={1}>{client?.name || 'Cliente'}</Text>
          </View>
          <StatusBadge status={entry.status} />
        </View>
        <Text style={styles.serviceDate}>
          {Number.isFinite(date.getTime())
            ? `${date.toLocaleDateString('pt-BR')} · ${date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
            : 'Data não informada'}
        </Text>
        {!!details && <Text style={styles.serviceDetails}>{details}</Text>}
        {!!entry.notes && <Text style={styles.serviceNotes}>{entry.notes}</Text>}
      </Pressable>
      <View style={styles.serviceActions}>
        <Pressable onPress={onEdit} disabled={busy} style={styles.serviceActionButton} accessibilityRole="button">
          <Ionicons name="create-outline" size={17} color={colors.primary} />
          <Text style={styles.serviceActionText}>Editar</Text>
        </Pressable>
        {entry.appointmentId && entry.status === 'completed' && (
          <Pressable onPress={onReopen} disabled={busy} style={styles.serviceActionButton} accessibilityRole="button">
            {busy ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="arrow-undo-outline" size={17} color={colors.primary} />}
            <Text style={styles.serviceActionText}>Reverter</Text>
          </Pressable>
        )}
        {!entry.appointmentId && (
          <Pressable onPress={onDelete} disabled={busy} style={styles.serviceActionButton} accessibilityRole="button">
            <Ionicons name="trash-outline" size={17} color={colors.danger} />
            <Text style={styles.serviceDeleteText}>Excluir</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default function ClientDetailScreen({ route, navigation }) {
  const {
    clients, appointments, services, preferences, addClientPhotos, deleteClientPhoto,
    updateClientPhotoService, updateClientPhotoTitle, updateClient, addClientService, updateClientService,
    deleteClientService, reopenAppointment,
  } = useSalon();
  const [activeTab, setActiveTab] = useState('results');
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(null);
  const [editVisible, setEditVisible] = useState(false);
  const [photoSource, setPhotoSource] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const [photoAction, setPhotoAction] = useState(null);
  const [photoActionError, setPhotoActionError] = useState('');
  const [photoMenuVisible, setPhotoMenuVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [editingService, setEditingService] = useState(false);
  const [serviceDraft, setServiceDraft] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [serviceMonth, setServiceMonth] = useState('all');
  const [photoLoadError, setPhotoLoadError] = useState(false);
  const [avatarSource, setAvatarSource] = useState(null);
  const [avatarError, setAvatarError] = useState('');
  const [serviceFormVisible, setServiceFormVisible] = useState(false);
  const [serviceToEdit, setServiceToEdit] = useState(null);
  const [serviceAction, setServiceAction] = useState('');
  const [serviceError, setServiceError] = useState('');
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const client = clients.find((item) => item.id === route.params?.clientId)
    || route.params?.client;
  const carouselHeight = Math.min(600, Math.max(300, windowHeight * 0.58));
  const photoSize = Math.floor((windowWidth - 28 - 6) / 3);
  const photos = normalizeClientPhotos(client?.photos, client?.id)
    .sort((a, b) => {
      const firstDate = Date.parse(b.date);
      const secondDate = Date.parse(a.date);
      return (Number.isFinite(firstDate) ? firstDate : 0) - (Number.isFinite(secondDate) ? secondDate : 0);
    });
  const albumGroups = [];
  const albumIndex = new Map();
  photos.forEach((photo, index) => {
    const key = photo.albumId || photo.id;
    const existingIndex = albumIndex.get(key);
    if (existingIndex === undefined) {
      albumIndex.set(key, albumGroups.length);
      albumGroups.push({ key, photos: [{ photo, index }] });
    } else {
      albumGroups[existingIndex].photos.push({ photo, index });
    }
  });
  const photoRows = [];
  for (let index = 0; index < albumGroups.length; index += 3) {
    photoRows.push(albumGroups.slice(index, index + 3));
  }
  const selectedPhoto = selectedPhotoIndex === null ? null : photos[selectedPhotoIndex];
  useEffect(() => {
    setPhotoLoadError(false);
  }, [selectedPhoto?.id, selectedPhoto?.image]);

  const clientServiceEntries = useMemo(() => {
    const recordsByAppointment = new Map(services
      .filter((item) => item.appointmentId)
      .map((item) => [item.appointmentId, item]));
    const appointmentEntries = appointments
      .filter((item) => item.clientId === client?.id)
      .map((appointment) => {
        const record = recordsByAppointment.get(appointment.id);
        const details = record || appointment.serviceDetails || {};
        return {
          key: `appointment-${appointment.id}`,
          appointmentId: appointment.id,
          record,
          status: appointment.status,
          name: appointment.service,
          date: appointment.status === 'completed'
            ? record?.completedAt || appointment.date
            : appointment.date,
          amount: details.amount ?? appointment.amount ?? null,
          amountPaid: details.amountPaid ?? null,
          durationMinutes: details.durationMinutes ?? null,
          paymentMethod: details.paymentMethod || appointment.paymentMethod || '',
          notes: details.notes || appointment.notes || '',
        };

      });
    const standaloneEntries = services
      .filter((item) => item.clientId === client?.id && !item.appointmentId)
      .map((service) => ({
        key: `service-${service.id}`,
        serviceId: service.id,
        record: service,
        status: service.status || 'completed',
        name: service.name,
        date: service.completedAt,
        amount: service.amount ?? null,
        amountPaid: service.amountPaid ?? null,
        durationMinutes: service.durationMinutes ?? null,
        paymentMethod: service.paymentMethod || '',
        notes: service.notes || '',
      }));
    return [...appointmentEntries, ...standaloneEntries]
      .sort((a, b) => {
        const first = Date.parse(b.date);
        const second = Date.parse(a.date);
        return (Number.isFinite(first) ? first : 0) - (Number.isFinite(second) ? second : 0);
      });
  }, [appointments, services, client?.id]);

  const addPhoto = async (source) => {
    setPhotoSource(source);
    setPhotoError('');
    try {
      const photosToAdd = await pickClientPhotos(source, client.name);
      if (photosToAdd?.length) {
        await addClientPhotos(client.id, photosToAdd);
        setActiveTab('results');
      }
    } catch (error) {
      setPhotoError(error.message || 'Não foi possível adicionar a foto. Tente novamente.');
    } finally {
      setPhotoSource(null);
    }
  };

  const savePhotoTitle = async () => {
    if (!selectedPhoto) return;
    setPhotoAction('title');
    setPhotoActionError('');
    try {
      await updateClientPhotoTitle(client.id, selectedPhoto.id, titleDraft);
      setEditingTitle(false);
    } catch (error) {
      setPhotoActionError(error.message || 'Não foi possível salvar o nome da foto.');
    } finally {
      setPhotoAction(null);
    }
  };

  const changeAvatar = async (source) => {
    setAvatarSource(source);
    setAvatarError('');
    try {
      const avatar = await pickClientAvatar(source);
      if (avatar) await updateClient(client.id, { avatar });
    } catch (error) {
      setAvatarError(error.message || 'Não foi possível atualizar a foto de perfil.');
    } finally {
      setAvatarSource(null);
    }
  };

  const chooseAvatarSource = () => {
    Alert.alert('Foto de perfil', 'Escolha de onde selecionar a foto.', [
      { text: 'Câmera', onPress: () => changeAvatar('camera') },
      { text: 'Galeria', onPress: () => changeAvatar('gallery') },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const closePhotoViewer = () => {
    if (photoAction) return;
    setSelectedPhotoIndex(null);
    setDeleteConfirmVisible(false);
    setEditingService(false);
    setEditingTitle(false);
    setPhotoMenuVisible(false);
    setPhotoActionError('');
  };

  const performPhotoAction = async (action) => {
    if (!selectedPhoto) return;
    setPhotoMenuVisible(false);
    setPhotoAction(action);
    setPhotoActionError('');
    try {
      if (action === 'save') {
        await savePhotoToDevice(selectedPhoto.image);
        Alert.alert('Foto salva', 'A foto foi salva na galeria do aparelho.');
      } else if (action === 'share') {
        await sharePhotoFile(selectedPhoto.image);
      } else {
        await Share.share({
          message: `Resultado de ${client.name}: ${selectedPhoto.service || selectedPhoto.title}${preferences.salonName ? ` · ${preferences.salonName}` : ''}`,
          title: 'Compartilhar legenda',
        });
      }
    } catch (error) {
      setPhotoActionError(error.message || 'Não foi possível realizar esta ação com a foto.');
    } finally {
      setPhotoAction(null);
    }
  };

  const savePhotoService = async () => {
    if (!selectedPhoto) return;
    setPhotoAction('service');
    setPhotoActionError('');
    try {
      await updateClientPhotoService(client.id, selectedPhoto.id, serviceDraft || null);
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

  const openServiceDetails = (entry) => {
    if (entry.appointmentId) {
      navigation.navigate('AppointmentDetail', { appointmentId: entry.appointmentId });
      return;
    }
    setServiceToEdit(entry.record);
    setServiceFormVisible(true);
  };

  const editServiceEntry = (entry) => {
    if (entry.appointmentId && entry.status !== 'completed') {
      navigation.navigate('AppointmentDetail', { appointmentId: entry.appointmentId });
      return;
    }
    setServiceToEdit(entry.record);
    setServiceFormVisible(true);
  };

  const saveClientService = (details) => (
    serviceToEdit
      ? updateClientService(serviceToEdit.id, details)
      : addClientService(client.id, details)
  );

  const revertServiceEntry = (entry) => {
    Alert.alert('Reverter atendimento?', 'O atendimento voltará para Agendado e deixará de contar como serviço concluído no financeiro.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Reverter',
        onPress: async () => {
          setServiceAction(entry.key);
          setServiceError('');
          try {
            await reopenAppointment(entry.appointmentId);
          } catch (error) {
            setServiceError(error.message || 'Não foi possível reverter o atendimento.');
          } finally {
            setServiceAction('');
          }
        },
      },
    ]);
  };

  const confirmDeleteService = (entry) => {
    Alert.alert('Excluir serviço?', 'O registro será removido do histórico e do financeiro. Fotos vinculadas ficarão sem serviço associado.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          setServiceAction(entry.key);
          setServiceError('');
          try {
            await deleteClientService(entry.record.id);
          } catch (error) {
            setServiceError(error.message || 'Não foi possível excluir o serviço.');
          } finally {
            setServiceAction('');
          }
        },
      },
    ]);
  };

  if (!client) {
    return <EmptyState title="Cliente não encontrada" message="Volte à lista e selecione uma cliente." />;
  }

  const clientServiceRecords = services
    .filter((service) => service.clientId === client.id)
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
  const serviceMonths = [...new Set(clientServiceEntries.map((entry) => {
    const date = new Date(entry.date);
    return Number.isFinite(date.getTime()) ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : '';
  }).filter(Boolean))].sort().reverse();
  const visibleServiceEntries = serviceMonth === 'all'
    ? clientServiceEntries
    : clientServiceEntries.filter((entry) => {
      const date = new Date(entry.date);
      return Number.isFinite(date.getTime())
        && `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === serviceMonth;
    });
  const items = activeTab === 'results' ? photoRows : visibleServiceEntries;
  const movePhoto = (direction) => {
    setPhotoMenuVisible(false);
    setSelectedPhotoIndex((current) => current === null || photos.length < 2 || editingService || editingTitle || photoAction
      ? current
      : (current + direction + photos.length) % photos.length);
  };

  return (
    <>
      <FlatList
        key={activeTab}
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        data={items}
        keyExtractor={(item) => activeTab === 'results' ? item[0].key : item.key}
        ListHeaderComponent={(
          <View>
            <View style={styles.profile}>
              <View style={styles.profileTop}>
                <Pressable
                  onPress={chooseAvatarSource}
                  disabled={Boolean(avatarSource)}
                  style={styles.avatarButton}
                  accessibilityRole="button"
                  accessibilityLabel="Alterar foto de perfil"
                >
                  {client.avatar
                    ? <Image source={{ uri: client.avatar }} style={styles.avatar} />
                    : <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.initial}>{client.name[0]}</Text></View>}
                  <View style={styles.avatarCamera}>
                    {avatarSource
                      ? <ActivityIndicator color="#FFFFFF" />
                      : <Ionicons name="camera" size={14} color="#FFFFFF" />}
                  </View>
                </Pressable>
                <View style={styles.metrics}>
                  <Metric value={photos.length} label="Resultados" />
                  <Metric
                    value={clientServiceEntries.filter((entry) => entry.status === 'completed').length}
                    label="Serviços"
                  />
                </View>
              </View>
              <Text style={styles.name}>{client.name}</Text>
              {!!client.notes && <Text style={styles.bio}>{client.notes}</Text>}
              {!!client.birthday && <Text style={styles.contact}>Aniversário: {formatBirthday(client.birthday)}</Text>}
              {preferences.showClientPhone && !!client.phone && <Text style={styles.contact}>{client.phone}</Text>}
              {!!client.email && <Text style={styles.contact}>{client.email}</Text>}
              {!!avatarError && <Text accessibilityRole="alert" style={styles.photoError}>{avatarError}</Text>}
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
            {activeTab === 'services' && (
              <>
              {!!serviceMonths.length && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.monthFilters}>
                  <Pressable
                    onPress={() => setServiceMonth('all')}
                    style={[styles.monthChip, serviceMonth === 'all' && styles.monthChipSelected]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: serviceMonth === 'all' }}
                  >
                    <Text style={[styles.monthChipText, serviceMonth === 'all' && styles.monthChipTextSelected]}>Todos</Text>
                  </Pressable>
                  {serviceMonths.map((month) => {
                    const [year, monthNumber] = month.split('-').map(Number);
                    const label = new Date(year, monthNumber - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
                    return (
                      <Pressable
                        key={month}
                        onPress={() => setServiceMonth(month)}
                        style={[styles.monthChip, serviceMonth === month && styles.monthChipSelected]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: serviceMonth === month }}
                      >
                        <Text style={[styles.monthChipText, serviceMonth === month && styles.monthChipTextSelected]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
                <Pressable
                  onPress={() => {
                    setServiceToEdit(null);
                    setServiceError('');
                    setServiceFormVisible(true);
                  }}
                  style={styles.addServiceButton}
                  accessibilityRole="button"
                >
                  <Ionicons name="add" size={19} color="#FFFFFF" />
                  <Text style={styles.addServiceText}>Adicionar serviço</Text>
                </Pressable>
                {!!serviceError && <Text accessibilityRole="alert" style={styles.photoError}>{serviceError}</Text>}
              </>
            )}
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
              {item.map((group) => (
                <PhotoResultItem
                  key={group.key}
                  photo={{ ...group.photos[0].photo, albumCount: group.photos.length }}
                  size={photoSize}
                  variant="grid"
                  onPress={() => setSelectedPhotoIndex(group.photos[0].index)}
                />
              ))}
            </View>
          )
          : (
            <ServiceRow
              entry={item}
              client={client}
              onOpen={() => openServiceDetails(item)}
              onEdit={() => editServiceEntry(item)}
              onReopen={() => revertServiceEntry(item)}
              onDelete={() => confirmDeleteService(item)}
              busy={serviceAction === item.key}
            />
          )}
        ListEmptyComponent={(
          <EmptyState
            compact
            title={activeTab === 'results' ? 'Ainda sem resultados' : 'Ainda sem serviços'}
            message={activeTab === 'results' ? 'As fotos das sessões aparecerão aqui.' : 'Agendamentos e serviços vinculados à cliente aparecerão aqui.'}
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
              <View style={styles.photoToolbar}>
                <Pressable
                  onPress={closePhotoViewer}
                  disabled={Boolean(photoAction)}
                  style={styles.toolbarButton}
                  accessibilityRole="button"
                  accessibilityLabel="Fechar visualização da foto"
                >
                  <Ionicons name="close" size={22} color="#FFFFFF" />
                </Pressable>
                {!!selectedPhoto && (
                  <Pressable
                    onPress={() => setPhotoMenuVisible((visible) => !visible)}
                    disabled={Boolean(photoAction) || editingService || editingTitle || deleteConfirmVisible}
                    style={styles.toolbarButton}
                    accessibilityRole="button"
                    accessibilityLabel="Mais opções para esta foto"
                  >
                    <Ionicons name="ellipsis-horizontal" size={23} color="#FFFFFF" />
                  </Pressable>
                )}
              </View>
              {photoMenuVisible && selectedPhoto && !deleteConfirmVisible && (
                <View style={styles.photoMenu}>
                  <Pressable onPress={() => performPhotoAction('save')} style={styles.menuOption} accessibilityRole="button">
                    <Ionicons name="download-outline" size={19} color={colors.ink} />
                    <Text style={styles.menuOptionText}>Salvar no aparelho</Text>
                  </Pressable>
                  <Pressable onPress={() => performPhotoAction('share')} style={styles.menuOption} accessibilityRole="button">
                    <Ionicons name="share-outline" size={19} color={colors.ink} />
                    <Text style={styles.menuOptionText}>Compartilhar foto</Text>
                  </Pressable>
                  <Pressable onPress={() => performPhotoAction('caption')} style={styles.menuOption} accessibilityRole="button">
                    <Ionicons name="chatbubble-ellipses-outline" size={19} color={colors.ink} />
                    <Text style={styles.menuOptionText}>Compartilhar legenda</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setServiceDraft(selectedPhoto.serviceId || '');
                      setEditingService(true);
                      setPhotoMenuVisible(false);
                      setPhotoActionError('');
                    }}
                    style={styles.menuOption}
                    accessibilityRole="button"
                  >
                    <Ionicons name="create-outline" size={19} color={colors.ink} />
                    <Text style={styles.menuOptionText}>Editar serviço</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setDeleteConfirmVisible(true);
                      setPhotoMenuVisible(false);
                      setPhotoActionError('');
                    }}
                    style={styles.menuOption}
                    accessibilityRole="button"
                  >
                    <Ionicons name="trash-outline" size={19} color={colors.danger} />
                    <Text style={[styles.menuOptionText, styles.menuDeleteText]}>Apagar foto</Text>
                  </Pressable>
                </View>
              )}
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
                      disabled={photos.length < 2 || editingService || editingTitle || Boolean(photoAction)}
                      style={[styles.carouselButton, (photos.length < 2 || editingService || editingTitle || photoAction) && styles.carouselDisabled]}
                      accessibilityRole="button"
                      accessibilityLabel="Foto anterior"
                    >
                      <Ionicons name="chevron-back" size={25} color="#FFFFFF" />
                    </Pressable>
                    <View style={styles.modalImageFrame}>
                      {photoLoadError ? (
                        <View style={styles.modalImageFallback}>
                          <Ionicons name="image-outline" size={34} color="#FFFFFF" />
                          <Text style={styles.modalImageFallbackText}>Não foi possível carregar esta foto</Text>
                        </View>
                      ) : (
                        <Image
                          source={{ uri: selectedPhoto.image }}
                          style={styles.modalImage}
                          resizeMode="contain"
                          onError={() => setPhotoLoadError(true)}
                        />
                      )}
                    </View>
                    <Pressable
                      onPress={() => movePhoto(1)}
                      disabled={photos.length < 2 || editingService || editingTitle || Boolean(photoAction)}
                      style={[styles.carouselButton, (photos.length < 2 || editingService || editingTitle || photoAction) && styles.carouselDisabled]}
                      accessibilityRole="button"
                      accessibilityLabel="Próxima foto"
                    >
                      <Ionicons name="chevron-forward" size={25} color="#FFFFFF" />
                    </Pressable>
                  </View>
                  <View style={styles.sessionDetails}>
                    <Text style={styles.photoCounter}>{selectedPhotoIndex + 1} de {photos.length} resultados</Text>
                    {editingTitle ? (
                      <>
                        <TextInput
                          value={titleDraft}
                          onChangeText={setTitleDraft}
                          style={styles.titleInput}
                          placeholder="Nome da foto"
                          placeholderTextColor={colors.muted}
                          accessibilityLabel="Editar nome da foto"
                          maxLength={100}
                        />
                        <View style={styles.photoActionButtons}>
                          <Pressable
                            onPress={() => setEditingTitle(false)}
                            disabled={Boolean(photoAction)}
                            style={[styles.actionButton, styles.cancelButton]}
                            accessibilityRole="button"
                          >
                            <Text style={styles.cancelButtonText}>Cancelar</Text>
                          </Pressable>
                          <Pressable
                            onPress={savePhotoTitle}
                            disabled={Boolean(photoAction)}
                            style={[styles.actionButton, styles.saveButton]}
                            accessibilityRole="button"
                          >
                            {photoAction === 'title' ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="checkmark" size={18} color="#FFFFFF" />}
                            <Text style={styles.saveButtonText}>{photoAction === 'title' ? 'Salvando...' : 'Salvar nome'}</Text>
                          </Pressable>
                        </View>
                      </>
                    ) : (
                      <View style={styles.titleRow}>
                        <Text style={styles.sessionTitle}>{selectedPhoto.title}</Text>
                        <Pressable
                          onPress={() => {
                            setTitleDraft(selectedPhoto.title || '');
                            setEditingTitle(true);
                            setPhotoMenuVisible(false);
                            setPhotoActionError('');
                          }}
                          style={styles.editTitleButton}
                          accessibilityRole="button"
                          accessibilityLabel="Editar nome da foto"
                        >
                          <Ionicons name="create-outline" size={18} color={colors.primary} />
                        </Pressable>
                      </View>
                    )}
                    <Text style={styles.sessionMeta}>
                      Serviço: {selectedPhoto.service || 'Sem vínculo'}
                    </Text>
                    <Text style={styles.sessionMeta}>{new Date(selectedPhoto.date).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
                    {editingService ? (
                      <>
                        <Text style={styles.servicePickerLabel}>Vincular a um serviço deste histórico</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.serviceChoices}>
                          <Pressable
                            onPress={() => setServiceDraft('')}
                            style={[styles.serviceChoice, !serviceDraft && styles.serviceChoiceSelected]}
                            accessibilityRole="button"
                            accessibilityState={{ selected: !serviceDraft }}
                          >
                            <Text style={[styles.serviceChoiceText, !serviceDraft && styles.serviceChoiceTextSelected]}>Sem vínculo</Text>
                          </Pressable>
                          {clientServiceRecords.map((service) => (
                            <Pressable
                              key={service.id}
                              onPress={() => setServiceDraft(service.id)}
                              style={[styles.serviceChoice, serviceDraft === service.id && styles.serviceChoiceSelected]}
                              accessibilityRole="button"
                              accessibilityState={{ selected: serviceDraft === service.id }}
                            >
                              <Text style={[styles.serviceChoiceText, serviceDraft === service.id && styles.serviceChoiceTextSelected]}>
                                {service.name}
                              </Text>
                            </Pressable>
                          ))}
                        </ScrollView>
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
                    ) : null}
                    {!!photoActionError && <Text accessibilityRole="alert" style={styles.photoActionError}>{photoActionError}</Text>}
                  </View>
                  {selectedPhotoIndex < photos.length - 1 && (
                    <View style={styles.photoSequence}>
                      <Text style={styles.sequenceHeading}>Próximas fotos</Text>
                      {photos.slice(selectedPhotoIndex + 1).map((photo, offset) => {
                        const nextIndex = selectedPhotoIndex + offset + 1;
                        return (
                          <Pressable
                            key={photo.id}
                            onPress={() => setSelectedPhotoIndex(nextIndex)}
                            disabled={editingService || editingTitle || Boolean(photoAction)}
                            style={styles.sequenceItem}
                            accessibilityRole="button"
                            accessibilityLabel={`Abrir foto ${nextIndex + 1}: ${photo.title}`}
                          >
                            <Image source={{ uri: photo.image }} style={styles.sequenceImage} resizeMode="contain" />
                            <Text style={styles.sequenceTitle} numberOfLines={1}>{photo.title}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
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
      <ClientServiceModal
        visible={serviceFormVisible}
        clientName={client.name}
        service={serviceToEdit}
        onClose={() => {
          setServiceFormVisible(false);
          setServiceToEdit(null);
        }}
        onSave={saveClientService}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: designTokens.spacing.md, paddingTop: designTokens.spacing.md, paddingBottom: designTokens.spacing.xl, flexGrow: 1 },
  profile: { backgroundColor: colors.surface, borderRadius: designTokens.radii.panel, borderWidth: 1, borderColor: colors.border, padding: designTokens.spacing.md, marginBottom: designTokens.spacing.sm, ...designTokens.elevation.card },
  profileTop: { flexDirection: 'row', alignItems: 'center', marginBottom: designTokens.spacing.sm },
  avatarButton: { width: 64, height: 64, borderRadius: 32 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.soft },
  avatarCamera: { position: 'absolute', right: 0, bottom: 0, width: 25, height: 25, borderRadius: 13, backgroundColor: colors.primaryDark, borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.primary, fontWeight: '700', fontSize: 30 },
  metrics: { flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 10 },
  metric: { alignItems: 'center', minWidth: 75 },
  metricValue: { color: colors.ink, fontSize: 22, fontWeight: '800' },
  metricLabel: { color: colors.muted, fontSize: 13, marginTop: 3 },
  name: { color: colors.ink, fontWeight: '800', fontSize: 20 },
  bio: { color: colors.ink, fontSize: 15, lineHeight: 22, marginTop: 5 },
  contact: { color: colors.muted, fontSize: 13, marginTop: 4 },
  editClientButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 44, borderRadius: designTokens.radii.control, backgroundColor: colors.soft, marginTop: designTokens.spacing.md },
  editClientText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  addServiceButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primaryDark, borderRadius: designTokens.radii.control, marginBottom: designTokens.spacing.md },
  addServiceText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: designTokens.radii.control, backgroundColor: colors.soft, marginBottom: designTokens.spacing.md },
  segmentButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 11, borderRadius: designTokens.radii.control - 2 },
  segmentSelected: { backgroundColor: colors.primaryDark },
  segmentText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  segmentTextSelected: { color: '#FFFFFF' },
  photoControls: { marginBottom: designTokens.spacing.md },
  photoButtons: { flexDirection: 'row', gap: designTokens.spacing.sm },
  photoButton: { flex: 1, minHeight: 46, borderRadius: designTokens.radii.control, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 },
  cameraButton: { backgroundColor: colors.primaryDark },
  galleryButton: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },
  cameraButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  galleryButtonText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  disabledButton: { opacity: 0.6 },
  uploadingText: { color: colors.muted, fontSize: 13, marginTop: 7 },
  photoError: { color: colors.danger, backgroundColor: '#F9E8E6', borderRadius: 9, padding: 10, marginTop: 7, fontSize: 14, lineHeight: 20 },
  gridRow: { flexDirection: 'row', justifyContent: 'flex-start', gap: 3 },
  serviceRow: { backgroundColor: colors.surface, borderRadius: designTokens.radii.card, borderWidth: 1, borderColor: colors.border, padding: designTokens.spacing.md, marginBottom: designTokens.spacing.sm, ...designTokens.elevation.card },
  serviceMain: { width: '100%' },
  serviceTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 },
  serviceHeadingCopy: { flex: 1, minWidth: 0 },
  serviceName: { flex: 1, minWidth: 0, color: colors.ink, fontWeight: '700', fontSize: 16 },
  serviceClient: { color: colors.muted, fontSize: 11, marginTop: 2 },
  serviceDate: { color: colors.muted, fontSize: 13, marginTop: 3 },
  serviceDetails: { color: colors.primary, fontSize: 13, fontWeight: '700', marginTop: 5 },
  serviceNotes: { color: colors.ink, fontSize: 13, lineHeight: 18, marginTop: 4 },
  serviceActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 9 },
  serviceActionButton: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, borderRadius: designTokens.radii.control, backgroundColor: colors.soft },
  serviceActionText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  serviceDeleteText: { color: colors.danger, fontSize: 13, fontWeight: '700' },
  monthFilters: { gap: 7, paddingBottom: 10 },
  monthChip: { minHeight: 34, justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: designTokens.radii.pill, paddingHorizontal: 12 },
  monthChipSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  monthChipText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  monthChipTextSelected: { color: '#FFFFFF' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(25, 16, 20, 0.96)' },
  modalContent: { flex: 1, paddingHorizontal: 16 },
  photoKeyboard: { flex: 1 },
  modalScrollContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: 10 },
  photoToolbar: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  toolbarButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  photoMenu: { alignSelf: 'flex-end', width: '82%', backgroundColor: colors.surface, borderRadius: designTokens.radii.card, paddingVertical: 5, marginBottom: 10, ...designTokens.elevation.floating },
  menuOption: { minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 13 },
  menuOptionText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  menuDeleteText: { color: colors.danger },
  carousel: { width: '100%', minHeight: 220, flexDirection: 'row', alignItems: 'center', flexShrink: 0, gap: 4 },
  carouselButton: { width: 42, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.17)' },
  carouselDisabled: { opacity: 0.35 },
  modalImageFrame: { flex: 1, height: '100%', minWidth: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  modalImage: { width: '100%', height: '100%', backgroundColor: 'transparent' },
  modalImageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 18 },
  modalImageFallbackText: { color: '#FFFFFF', fontSize: 14, textAlign: 'center' },
  sessionDetails: { backgroundColor: colors.surface, borderRadius: designTokens.radii.card, padding: designTokens.spacing.lg, marginTop: designTokens.spacing.md, ...designTokens.elevation.card },
  photoSequence: { gap: 12, marginTop: designTokens.spacing.md },
  sequenceHeading: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  sequenceItem: { overflow: 'hidden', borderRadius: designTokens.radii.card, backgroundColor: colors.surface },
  sequenceImage: { width: '100%', height: 300, backgroundColor: '#171316' },
  sequenceTitle: { color: colors.ink, fontSize: 14, fontWeight: '700', padding: 11 },
  photoCounter: { color: colors.primary, fontSize: 13, fontWeight: '800', marginBottom: 5 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sessionTitle: { color: colors.ink, fontWeight: '800', fontSize: 20 },
  titleInput: { minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 11, color: colors.ink, fontSize: 16 },
  editTitleButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.soft },
  sessionMeta: { color: colors.muted, fontSize: 15, marginTop: 7 },
  photoActionButtons: { flexDirection: 'row', flexWrap: 'nowrap', gap: 8, marginTop: 10 },
  actionButton: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingHorizontal: 6 },
  saveButton: { backgroundColor: colors.primaryDark },
  saveButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  deleteButton: { backgroundColor: colors.danger },
  deleteButtonText: { color: colors.background, fontSize: 14, fontWeight: '700' },
  cancelButton: { backgroundColor: colors.soft, borderWidth: 1, borderColor: colors.border },
  cancelButtonText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  servicePickerLabel: { color: colors.ink, fontSize: 14, fontWeight: '700', marginTop: 11, marginBottom: 7 },
  serviceChoices: { gap: 7, paddingVertical: 2 },
  serviceChoice: { minHeight: 38, justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, borderRadius: 18, paddingHorizontal: 11 },
  serviceChoiceSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  serviceChoiceText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  serviceChoiceTextSelected: { color: '#FFFFFF' },
  photoActionError: { color: colors.danger, fontSize: 13, marginTop: 8 },
  confirmCard: { backgroundColor: colors.surface, borderRadius: designTokens.radii.panel, padding: designTokens.spacing.lg, ...designTokens.elevation.card },
  confirmTitle: { color: colors.ink, fontWeight: '800', fontSize: 20 },
  confirmMessage: { color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 8 },
  confirmButtons: { flexDirection: 'row', gap: 8, marginTop: 18 },
});
