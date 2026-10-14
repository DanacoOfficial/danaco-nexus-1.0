import { connect, type Ready } from './connection';

type Connector = typeof connect;

/** One live session per opened mail account, so switching accounts does not reconnect or lose state. */
export class AccountSessions {
  private readonly sessions = new Map<string, Promise<Ready>>();

  constructor(private readonly connector: Connector = connect) {}

  open(accountId: string | undefined, onCollaboration: () => void, onMail: () => void): Promise<Ready> {
    const key = accountId ?? '';
    let session = this.sessions.get(key);
    if (!session) {
      session = this.connector(accountId, onCollaboration, onMail);
      this.sessions.set(key, session);
      session.then(
        (ready) => {
          if (!this.sessions.has(ready.api.accountId))
            this.sessions.set(ready.api.accountId, Promise.resolve(ready));
        },
        () => {
          this.sessions.delete(key);
        },
      );
    }
    return session;
  }

  private async opened(): Promise<Ready[]> {
    const settled = await Promise.allSettled(this.sessions.values());
    return [...new Set(settled.flatMap((entry) => (entry.status === 'fulfilled' ? [entry.value] : [])))];
  }

  async stopAll(): Promise<void> {
    for (const ready of await this.opened()) ready.stop();
    this.sessions.clear();
  }

  async forgetAll(): Promise<void> {
    await Promise.all((await this.opened()).map((ready) => ready.forget()));
    this.sessions.clear();
  }
}
