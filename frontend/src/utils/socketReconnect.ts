import type { Socket } from 'socket.io-client';

const RETRY_DELAY_MS = 1500;

/**
 * socket.io does not retry after the SERVER closes a connection. The server does that when access changes
 * (password change, role change); try again shortly, and the handshake decides whether this session still may.
 * Returns a function for the effect cleanup, so a pending retry never reopens a socket that was closed.
 */
export const reconnectAfterServerDisconnect = (socket: Socket): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  socket.on('disconnect', (reason) => {
    if (reason === 'io server disconnect') timer = setTimeout(() => socket.connect(), RETRY_DELAY_MS);
  });
  return () => clearTimeout(timer);
};

/** Runs on every connection after the first: events sent while the socket was down are lost, so read again. */
export const onReconnect = (socket: Socket, handler: () => void): void => {
  let connectedBefore = false;
  socket.on('connect', () => {
    if (connectedBefore) handler();
    connectedBefore = true;
  });
};
