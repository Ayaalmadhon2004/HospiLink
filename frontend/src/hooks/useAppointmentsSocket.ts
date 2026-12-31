// frontend/src/hooks/useAppointmentsSocket.ts
import { onReconnect, reconnectAfterServerDisconnect } from '../utils/socketReconnect';
import { logger } from '../utils/logger';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import type { Appointment } from '../services/appointmentsService';
import { SOCKET_URL } from '../config/env';

interface AppointmentUpdate {
  type: 'created' | 'updated' | 'cancelled';
  data: Appointment;
}


export const useAppointmentsSocket = () => {
  const [latestUpdate, setLatestUpdate] = useState<AppointmentUpdate | null>(null);
  // Grows on every reconnection: what happened in between has to be read again.
  const [resyncs, setResyncs] = useState(0);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['polling', 'websocket'],
      withCredentials: true,
    });
    const stopReconnect = reconnectAfterServerDisconnect(socket);
    onReconnect(socket, () => setResyncs((count) => count + 1));

    socket.on('connect', () => {
      setIsConnected(true);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('connect_error', (err) => {
      logger.warn('Appointments socket error:', err.message);
      setIsConnected(false);
    });

    socket.on('appointment-created', (data) => {
      setLatestUpdate({ type: 'created', data });
    });

    socket.on('appointment-updated', (data) => {
      setLatestUpdate({ type: 'updated', data });
    });

    socket.on('appointment-cancelled', (data) => {
      setLatestUpdate({ type: 'cancelled', data });
    });

    return () => {
      stopReconnect();
      socket.disconnect();
    };
  }, []);

  return { latestUpdate, isConnected, resyncs };
};