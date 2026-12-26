// Sockets are authorised once, at the handshake. Whatever takes access away over HTTP must also drop the open
// sockets, otherwise they keep receiving patient events until the browser tab is closed.
import logger from '../config/logger';
import { getIO } from '../utils/socket';

export const userRoom = (userId: string): string => `user-${userId}`;
export const sessionRoom = (jti: string): string => `session-${jti}`;

const drop = (room: string, exceptRoom?: string): void => {
  try {
    const target = getIO().in(room);
    (exceptRoom ? target.except(exceptRoom) : target).disconnectSockets(true);
  } catch (err) {
    // The HTTP change is already committed; never turn it into an error.
    logger.error({ err, room }, 'Could not disconnect live sockets');
  }
};

/** Every socket of the user; `keepJti` spares the session that made the change. */
export const disconnectUser = (userId: string, keepJti?: string): void =>
  drop(userRoom(userId), keepJti ? sessionRoom(keepJti) : undefined);

/** Only the sockets opened with one session token (logout). */
export const disconnectSession = (jti: string): void => drop(sessionRoom(jti));
