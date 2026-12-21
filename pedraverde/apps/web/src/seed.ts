import type { Habit } from '@pedraverde/shared';

const ALL = [0, 1, 2, 3, 4, 5, 6];
const WEEK = [1, 2, 3, 4, 5];

// Hábitos iniciais da rotina, só para testar. Serão substituídos pelos dados do servidor.
export const SEED_HABITS: Habit[] = [
  { id: 's1', name: 'Dormir e acordar no horário', description: 'Horários iguais ou pouco variados', difficulty: 'medium', color: '', days: ALL },
  { id: 's2', name: 'Escovar os dentes', description: '3 vezes ao dia', difficulty: 'easy', color: '', days: ALL },
  { id: 's3', name: 'Passar fio dental', description: 'Ao menos uma vez ao dia', difficulty: 'easy', color: '', days: ALL },
  { id: 's4', name: 'Flexões', description: '15 de manhã e 15 antes do banho', difficulty: 'medium', color: '', days: ALL },
  { id: 's5', name: 'Pular corda', description: '15 minutos', difficulty: 'medium', color: '', days: ALL },
  { id: 's6', name: 'Ler', description: 'Nem que sejam 2 páginas', difficulty: 'easy', color: '', days: ALL },
  { id: 's7', name: 'Estudar Ensino Médio', description: '2h30', difficulty: 'hard', color: '', days: WEEK },
  { id: 's8', name: 'Estudar técnico', description: '1h30', difficulty: 'hard', color: '', days: WEEK },
  { id: 's9', name: 'Revisar estudos', description: 'Ao menos 2 horas', difficulty: 'hard', color: '', days: [0, 6] },
];
