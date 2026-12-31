import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Socket } from 'socket.io-client';
import { onReconnect, reconnectAfterServerDisconnect } from './socketReconnect';

const fakeSocket = () => {
  const listeners: Record<string, ((arg?: string) => void)[]> = {};
  const connect = vi.fn();
  const socket = { on: (event: string, fn: (arg?: string) => void) => (listeners[event] ??= []).push(fn), connect };
  const fire = (event: string, arg?: string) => listeners[event]?.forEach((fn) => fn(arg));
  return { socket: socket as unknown as Socket, fire, connect };
};

describe('socket reconnection', () => {
  afterEach(() => vi.useRealTimers());

  it('connects again only when the server closed the connection', () => {
    vi.useFakeTimers();
    const { socket, fire, connect } = fakeSocket();
    reconnectAfterServerDisconnect(socket);
    fire('disconnect', 'transport close');
    vi.runAllTimers();
    expect(connect).not.toHaveBeenCalled();
    fire('disconnect', 'io server disconnect');
    vi.runAllTimers();
    expect(connect).toHaveBeenCalledTimes(1);
  });

  it('asks for a re-read on reconnections, not on the first connection', () => {
    const { socket, fire } = fakeSocket();
    const handler = vi.fn();
    onReconnect(socket, handler);
    fire('connect');
    expect(handler).not.toHaveBeenCalled();
    fire('connect');
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
