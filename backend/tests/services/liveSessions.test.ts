import { mockDisconnect } from '../mocks/io';
import { disconnectSession, disconnectUser } from '../../src/services/liveSessions';


describe('liveSessions', () => {
  it('drops every socket of a user', () => {
    disconnectUser('u1');
    expect(mockDisconnect).toHaveBeenCalledWith('user-u1', undefined);
  });

  it('spares the session that made the change', () => {
    disconnectUser('u1', 'j1');
    expect(mockDisconnect).toHaveBeenCalledWith('user-u1', 'session-j1');
  });

  it('drops one session on logout', () => {
    disconnectSession('j1');
    expect(mockDisconnect).toHaveBeenCalledWith('session-j1', undefined);
  });

  it('never fails the HTTP request when sockets cannot be reached', () => {
    mockDisconnect.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    expect(() => disconnectUser('u1')).not.toThrow();
  });
});
