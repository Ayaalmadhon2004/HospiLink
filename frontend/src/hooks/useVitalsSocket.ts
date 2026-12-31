// frontend/src/hooks/useVitalsSocket.ts
import { onReconnect, reconnectAfterServerDisconnect } from '../utils/socketReconnect';
import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import type { Vitals } from '../types/vitals';
import { SOCKET_URL } from '../config/env';


export const useVitalsSocket = (patientId: string) => {
  const [latestVital, setLatestVital] = useState<Vitals | null>(null);
  // Grows on every reconnection: what happened in between has to be read again.
  const [resyncs, setResyncs] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!patientId) return;

    const socket = io(SOCKET_URL, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });
    const stopReconnect = reconnectAfterServerDisconnect(socket);
    onReconnect(socket, () => setResyncs((count) => count + 1));

    socketRef.current = socket;

    // Rooms are forgotten on every disconnect: join again each time the connection comes back.
    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('join-room', patientId);
    });
    socket.on('disconnect', () => setIsConnected(false));
    socket.on('connect_error', () => {
      setIsConnected(false);
    });

    socket.connect();

    const handleNewVital = (data: Vitals) => {
      setLatestVital(data);
    };
    socket.on('new-vital', handleNewVital);

    return () => {
      socket.emit('leave-room', patientId);
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('new-vital', handleNewVital);
      stopReconnect();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [patientId]);

  return { latestVital, isConnected, resyncs };
};