// frontend/src/hooks/useStaffSocket.ts
import { onReconnect, reconnectAfterServerDisconnect } from '../utils/socketReconnect';
import { logger } from '../utils/logger';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import type { Shift } from '../types/staff';
import { SOCKET_URL } from '../config/env';


export const useStaffSocket = (department?: string) => {
  const [latestShift, setLatestShift] = useState<(Shift & { deleted?: boolean }) | null>(null);
  // Grows when the lists have to be read again: after a reconnection, or a change to the staff.
  const [resyncs, setResyncs] = useState(0);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!department) return;

    const socket = io(SOCKET_URL, {
      transports: ['polling', 'websocket'],
      withCredentials: true,
    });
    const stopReconnect = reconnectAfterServerDisconnect(socket);
    onReconnect(socket, () => setResyncs((count) => count + 1));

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

    // A staff member was added, changed or removed elsewhere: read the lists again.
    socket.on('staff-update', () => setResyncs((count) => count + 1));

    return () => {
      socket.emit('leave-department', department);
      stopReconnect();
      socket.disconnect();
    };
  }, [department]);

  return { latestShift, isConnected, resyncs };
};