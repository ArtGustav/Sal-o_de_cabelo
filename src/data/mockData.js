import { DEFAULT_GROQ_MODEL } from './groqModels';

const dayAt = (offset, hour, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

export const initialClients = [
  {
    id: 'client-1',
    name: 'Maria Oliveira',
    phone: '(11) 99999-1234',
    email: 'maria@email.com',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=240&h=240&fit=crop&crop=faces',
    birthday: '',
    notes: 'Prefere produtos sem perfume.',
    photos: [
      { id: 'photo-1', title: 'Morena iluminada', date: dayAt(-25, 12), service: 'Coloração', image: 'https://images.unsplash.com/photo-1560869713-7d0a29430803?w=900&h=700&fit=crop' },
      { id: 'photo-2', title: 'Corte em camadas', date: dayAt(-60, 12), service: 'Corte', image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=900&h=700&fit=crop' },
    ],
  },
  {
    id: 'client-2',
    name: 'Ana Souza',
    phone: '(11) 98888-5678',
    email: 'ana@email.com',
    avatar: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=240&h=240&fit=crop&crop=faces',
    birthday: '',
    notes: 'Cabelo cacheado; usar difusor.',
    photos: [
      { id: 'photo-3', title: 'Finalização de cachos', date: dayAt(-12, 12), service: 'Escova e finalização', image: 'https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?w=900&h=700&fit=crop' },
    ],
  },
  {
    id: 'client-3',
    name: 'Juliana Costa',
    phone: '(11) 97777-9012',
    email: 'juliana@email.com',
    avatar: 'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=240&h=240&fit=crop&crop=faces',
    birthday: '',
    notes: '',
    photos: [],
  },
  {
    id: 'client-4',
    name: 'Camila Rocha',
    phone: '(11) 96666-3456',
    email: 'camila@email.com',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=240&h=240&fit=crop&crop=faces',
    birthday: '',
    notes: 'Prefere horários no fim do dia.',
    photos: [
      { id: 'photo-4', title: 'Mechas e tonalização', date: dayAt(-6, 12), service: 'Mechas e tonalização', image: 'https://images.unsplash.com/photo-1519699047748-de8e457a634e?w=900&h=700&fit=crop' },
    ],
  },
  {
    id: 'client-5',
    name: 'Beatriz Lima',
    phone: '(11) 95555-7890',
    email: 'bia@email.com',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=240&h=240&fit=crop&crop=faces',
    birthday: '',
    notes: 'Nova cliente; confirmar preferência de produtos.',
    photos: [],
  },
];

export const initialAppointments = [
  { id: 'appointment-1', clientId: 'client-1', clientName: 'Maria Oliveira', service: 'Escova', date: dayAt(0, 14), status: 'scheduled', notes: '' },
  { id: 'appointment-2', clientId: 'client-2', clientName: 'Ana Souza', service: 'Corte + hidratação', date: dayAt(0, 16, 30), status: 'scheduled', notes: '' },
  { id: 'appointment-3', clientId: 'client-3', clientName: 'Juliana Costa', service: 'Coloração', date: dayAt(1, 10), status: 'scheduled', notes: '' },
  { id: 'appointment-4', clientId: 'client-1', clientName: 'Maria Oliveira', service: 'Corte', date: dayAt(-1, 11), status: 'completed', notes: '' },
  { id: 'appointment-5', clientId: 'client-4', clientName: 'Camila Rocha', service: 'Escova modelada', date: dayAt(0, 18), status: 'scheduled', notes: 'Exemplo de horário no fim do dia.' },
  { id: 'appointment-6', clientId: 'client-2', clientName: 'Ana Souza', service: 'Hidratação', date: dayAt(1, 0), status: 'scheduled', timeNotSet: true, notes: 'Exemplo de agendamento sem horário definido.' },
  { id: 'appointment-7', clientId: 'client-5', clientName: 'Beatriz Lima', service: 'Avaliação capilar', date: dayAt(2, 11), status: 'scheduled', notes: 'Exemplo de primeira visita.' },
  { id: 'appointment-8', clientId: 'client-2', clientName: 'Ana Souza', service: 'Hidratação e escova', date: dayAt(-3, 14), status: 'completed', notes: 'Finalização com difusor.' },
  { id: 'appointment-9', clientId: 'client-4', clientName: 'Camila Rocha', service: 'Mechas e tonalização', date: dayAt(-6, 10), status: 'completed', notes: '' },
];

export const initialServices = [
  { id: 'service-1', appointmentId: 'appointment-4', clientId: 'client-1', clientName: 'Maria Oliveira', name: 'Corte', completedAt: dayAt(-1, 12), notes: '', durationMinutes: null, amountPaid: null, paymentMethod: '' },
  { id: 'service-2', appointmentId: 'appointment-8', clientId: 'client-2', clientName: 'Ana Souza', name: 'Hidratação e escova', completedAt: dayAt(-3, 15), notes: 'Finalização com difusor.', durationMinutes: 90, amount: 180, amountPaid: 180, paymentMethod: 'Pix' },
  { id: 'service-3', appointmentId: 'appointment-9', clientId: 'client-4', clientName: 'Camila Rocha', name: 'Mechas e tonalização', completedAt: dayAt(-6, 13), notes: '', durationMinutes: 180, amount: 420, amountPaid: 420, paymentMethod: 'Crédito' },
];

export const initialSalonData = {
  clients: initialClients,
  appointments: initialAppointments,
  services: initialServices,
  preferences: {
    salonName: 'Meu Salão',
    showClientPhone: true,
    aiModel: DEFAULT_GROQ_MODEL,
    fontSize: 'standard',
    highContrast: false,
    largeTargets: false,
    theme: 'light',
  },
};
