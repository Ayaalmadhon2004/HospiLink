import type { Socket } from 'socket.io-client';

const RETRY_DELAY_MS = 1500;

/**
 * socket.io does not retry after the SERVER closes a connection. The server does that when access changes
 * (password change, role change); try again shortly, and the handshake decides whether this session still may.
 */
export const reconnectAfterServerDisconnect = (socket: Socket): void => {
  socket.on('disconnect', (reason) => {
    if (reason === 'io server disconnect') setTimeout(() => socket.connect(), RETRY_DELAY_MS);
  });
};
