// frontend/src/hooks/useStaffSocket.ts
import { reconnectAfterServerDisconnect } from '../utils/socketReconnect';
import { logger } from '../utils/logger';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import type { Shift } from '../types/staff';
import { SOCKET_URL } from '../config/env';


export const useStaffSocket = (department?: string) => {
  const [latestShift, setLatestShift] = useState<(Shift & { deleted?: boolean }) | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!department) return;

    const socket = io(SOCKET_URL, {
      transports: ['polling', 'websocket'],
      withCredentials: true,
    });
    const stopReconnect = reconnectAfterServerDisconnect(socket);

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('join-department', department);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('connect_error', (err) => {
      logger.warn('Staff socket error:', err.message);
      setIsConnected(false);
    });

    socket.on('shift-update', (data) => {
      setLatestShift(data);
    });

    socket.on('shift-delete', (data) => {
      setLatestShift({ ...data, deleted: true });
    });

    return () => {
      socket.emit('leave-department', department);
      stopReconnect();
      socket.disconnect();
    };
  }, [department]);

  return { latestShift, isConnected };
};