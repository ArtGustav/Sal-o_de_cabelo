import React, { useEffect, useState } from 'react';
import { createNavigationContainerRef, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityIndicator, Icon, Text, View } from './src/components/AdaptiveUI';
import QuickActionsFab from './src/components/QuickActionsFab';
import { SalonProvider, useSalon } from './src/services/SalonContext';
import { useAppearance } from './src/services/AppearanceContext';
import {
  addNotificationResponseReceivedListener,
  clearLastNotificationResponseAsync,
  getLastNotificationResponseAsync,
  setNotificationHandler,
} from './src/services/notificationsApi';
import colors, { designTokens, isDarkTheme } from './src/theme';
import AgendaScreen from './src/screens/AgendaScreen';
import ClientsScreen from './src/screens/ClientsScreen';
import AssistantScreen from './src/screens/AssistantScreen';
import ClientDetailScreen from './src/screens/ClientDetailScreen';
import AppointmentDetailScreen from './src/screens/AppointmentDetailScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import HomeScreen from './src/screens/HomeScreen';
import CalendarScreen from './src/screens/CalendarScreen';
import FinancialScreen from './src/screens/FinancialScreen';

const Tab = createMaterialTopTabNavigator();
const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef();
let pendingAppointmentNotification = null;
let lastHandledNotification = '';

function openAppointmentFromNotification(response) {
  const data = response?.notification?.request?.content?.data;
  const appointmentId = data?.appointmentId;
  if (typeof appointmentId !== 'string') return;
  const signature = `${response.notification.request.identifier}:${response.actionIdentifier}`;
  if (signature === lastHandledNotification) return;
  lastHandledNotification = signature;
  const params = {
    appointmentId,
    confirmRequested: response.actionIdentifier === 'open-to-confirm',
  };
  if (navigationRef.isReady()) {
    navigationRef.navigate('AppointmentDetail', params);
  } else {
    pendingAppointmentNotification = params;
  }
  clearLastNotificationResponseAsync()
    .catch((error) => console.warn('Não foi possível limpar a notificação já processada.', error));
}

function NotificationResponseBridge() {
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    const subscription = addNotificationResponseReceivedListener(openAppointmentFromNotification);
    getLastNotificationResponseAsync()
      .then(openAppointmentFromNotification)
      .catch((error) => console.warn('Não foi possível ler o toque na notificação anterior.', error));
    return () => subscription.remove();
  }, []);

  return null;
}

function MainTabs({ navigation, hideQuickActions }) {
  const { colors, fontScale, largeTargets } = useAppearance();
  const insets = useSafeAreaInsets();
  const tabBarContentHeight = largeTargets ? 72 : 60;
  const openQuickAction = (screen, quickAction) => {
    navigation.navigate('Início', {
      screen,
      params: { quickAction, quickActionId: Date.now() },
    });
  };
  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        tabBarPosition="bottom"
        screenOptions={({ route }) => ({
          headerShown: false,
          swipeEnabled: true,
          animationEnabled: true,
          lazy: true,
          lazyPreloadDistance: 1,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            height: tabBarContentHeight + insets.bottom,
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: StyleSheet.hairlineWidth,
            paddingTop: 4,
            paddingBottom: Math.max(insets.bottom, 8),
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: -4 },
            shadowOpacity: 0.07,
            shadowRadius: 12,
            elevation: 10,
          },
          tabBarIndicatorStyle: { backgroundColor: 'transparent' },
          tabBarItemStyle: largeTargets ? { minHeight: 62 } : undefined,
          tabBarLabelStyle: { fontSize: 11 * fontScale, fontWeight: '700', textTransform: 'none', letterSpacing: -0.15 },
          tabBarIcon: ({ color, size }) => {
            const icons = {
              'Início': 'home-outline',
              Agenda: 'calendar-outline',
              'Clientes & Galeria': 'people-outline',
              'IA Secretaria': 'sparkles-outline',
              Configurações: 'settings-outline',
            };
            return <Icon name={icons[route.name]} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Início" component={HomeScreen} />
        <Tab.Screen name="Agenda" component={AgendaScreen} />
        <Tab.Screen name="Clientes & Galeria" component={ClientsScreen} options={{ title: 'Clientes' }} />
        <Tab.Screen
          name="IA Secretaria"
          component={AssistantScreen}
          options={{ title: 'IA' }}
        />
        <Tab.Screen name="Configurações" component={SettingsScreen} options={{ title: 'Ajustes' }} />
      </Tab.Navigator>
      {!hideQuickActions && (
        <QuickActionsFab
          bottomOffset={insets.bottom + (largeTargets ? 92 : 78)}
          onNewAppointment={() => openQuickAction('Agenda', 'newAppointment')}
          onNewClient={() => openQuickAction('Clientes & Galeria', 'newClient')}
        />
      )}
    </View>
  );
}

function RootNavigator() {
  const { loading, error } = useSalon();
  const { colors, effectiveTheme, fontScale } = useAppearance();
  const [activeRouteName, setActiveRouteName] = useState('');

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.loadingText}>Carregando os dados do salão...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={styles.errorTitle}>Não foi possível carregar os dados</Text>
        <Text style={styles.loadingText}>{error}</Text>
      </View>
    );
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        setActiveRouteName(navigationRef.getCurrentRoute()?.name || '');
        if (!pendingAppointmentNotification) return;
        navigationRef.navigate('AppointmentDetail', pendingAppointmentNotification);
        pendingAppointmentNotification = null;
      }}
      onStateChange={() => setActiveRouteName(navigationRef.getCurrentRoute()?.name || '')}
      theme={{
        ...DefaultTheme,
        dark: isDarkTheme(effectiveTheme),
        colors: {
          ...DefaultTheme.colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.surface,
          text: colors.ink,
          border: colors.border,
          notification: colors.accent,
        },
      }}
    >
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.ink, fontWeight: '800', fontSize: 19 * fontScale, letterSpacing: -0.25 },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="Início" options={{ headerShown: false }}>
          {(screenProps) => (
            <MainTabs
              {...screenProps}
              hideQuickActions={activeRouteName === 'IA Secretaria' || activeRouteName === 'Configurações'}
            />
          )}
        </Stack.Screen>
        <Stack.Screen
          name="ClientDetail"
          component={ClientDetailScreen}
          options={{ title: 'Perfil da cliente' }}
        />
        <Stack.Screen
          name="AppointmentDetail"
          component={AppointmentDetailScreen}
          options={{ title: 'Detalhes do agendamento' }}
        />
        <Stack.Screen
          name="Calendar"
          component={CalendarScreen}
          options={{ title: 'Calendário do mês' }}
        />
        <Stack.Screen
          name="Financial"
          component={FinancialScreen}
          options={{ title: 'Financeiro' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function AppStatusBar() {
  const { colors, effectiveTheme } = useAppearance();
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    let active = true;
    const updateNavigationBar = async () => {
      try {
        await Promise.all([
          NavigationBar.setBackgroundColorAsync(colors.background),
          NavigationBar.setButtonStyleAsync(isDarkTheme(effectiveTheme) ? 'light' : 'dark'),
        ]);
      } catch (error) {
        if (active) console.warn('Não foi possível atualizar a barra de navegação do Android.', error);
      }
    };
    updateNavigationBar();
    return () => { active = false; };
  }, [colors.background, effectiveTheme]);

  return (
    <StatusBar
      style={isDarkTheme(effectiveTheme) ? 'light' : 'dark'}
      backgroundColor={colors.background}
    />
  );
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <SalonProvider>
        <AppStatusBar />
        <NotificationResponseBridge />
        <RootNavigator />
      </SalonProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { marginTop: 12, color: colors.muted, textAlign: 'center', fontSize: 15 },
  errorTitle: { color: '#9B2C2C', fontWeight: '700', fontSize: 19, textAlign: 'center' },
});
