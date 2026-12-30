// frontend/src/hooks/useDispatchSocket.ts
import { onReconnect, reconnectAfterServerDisconnect } from '../utils/socketReconnect';
import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { SOCKET_URL } from '../config/env';


export interface UnitUpdate {
  unitId: string;
  unitCode?: string;
  status: string;
  lat?: number;
  lng?: number;
  eta?: number;
  timestamp: Date;
}

export interface CriticalAlert {
  message: string;
  [key: string]: unknown;
}

export interface DispatchCall {
  callId: string;
  type: string;
  location: string;
  priority: string;
  timestamp: Date;
}

export const useDispatchSocket = () => {
  const socketRef = useRef<Socket | null>(null);
  const [latestUnitUpdate, setLatestUnitUpdate] = useState<UnitUpdate | null>(null);
  const [latestCall, setLatestCall] = useState<DispatchCall | null>(null);
  const [criticalAlert, setCriticalAlert] = useState<CriticalAlert | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  // Counts events after which the units or the waiting calls must be read again.
  const [changes, setChanges] = useState(0);

  // Rooms joined on request are forgotten on every disconnect, so they are remembered and joined again.
  const departments = useRef(new Set<string>());
  const units = useRef(new Set<string>());

  useEffect(() => {
    const joinedDepartments = departments.current;
    const trackedUnits = units.current;
    const newSocket = io(SOCKET_URL, {
      transports: ['polling', 'websocket'],
      withCredentials: true,
    });
    const stopReconnect = reconnectAfterServerDisconnect(newSocket);
    onReconnect(newSocket, () => setChanges((count) => count + 1));

    newSocket.on('connect', () => {
      setIsConnected(true);
      newSocket.emit('join-dispatch');
      joinedDepartments.forEach((department) => newSocket.emit('join-department', department));
      trackedUnits.forEach((unitId) => newSocket.emit('track-unit', unitId));
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    newSocket.on('connect_error', () => {
      setIsConnected(false);
    });

    newSocket.on('unit-status-update', (data: UnitUpdate) => {
      setLatestUnitUpdate(data);
    });

    newSocket.on('unit-location', (data: UnitUpdate) => {
      setLatestUnitUpdate(data);
    });

    newSocket.on('new-call', (data: DispatchCall) => {
      setLatestCall(data);
    });

    newSocket.on('critical-alert', (data: CriticalAlert) => {
      setCriticalAlert(data);
    });

    newSocket.on('call-assigned', (data: UnitUpdate) => {
      setLatestUnitUpdate(data);
    });

    ['new-call', 'call-assigned', 'call-completed', 'call-cancelled', 'unit-created', 'unit-updated', 'unit-deleted'].forEach(
      (event) => newSocket.on(event, () => setChanges((count) => count + 1)),
    );

    socketRef.current = newSocket;

    return () => {
      newSocket.emit('leave-dispatch');
      stopReconnect();
      newSocket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const joinDepartment = useCallback((department: string) => {
    departments.current.add(department);
    socketRef.current?.emit('join-department', department);
  }, []);

  const leaveDepartment = useCallback((department: string) => {
    departments.current.delete(department);
    socketRef.current?.emit('leave-department', department);
  }, []);

  const trackUnit = useCallback((unitId: string) => {
    units.current.add(unitId);
    socketRef.current?.emit('track-unit', unitId);
  }, []);

  const untrackUnit = useCallback((unitId: string) => {
    units.current.delete(unitId);
    socketRef.current?.emit('untrack-unit', unitId);
  }, []);

  return {
    isConnected,
    latestUnitUpdate,
    latestCall,
    changes,
    criticalAlert,
    joinDepartment,
    leaveDepartment,
    trackUnit,
    untrackUnit
  };
};