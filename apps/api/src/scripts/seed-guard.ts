/** Printed in the README: fine on a developer's machine, never on a public site. */
export const DEMO_PASSWORD = 'password123';
const MIN_PASSWORD = 12;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', 'mongo'];

/** True when every server of the address is on this machine (or the compose network). */
export function isLocalDatabase(uri: string): boolean {
  const hosts =
    uri
      .replace(/^mongodb(\+srv)?:\/\//, '')
      .split(/[/?]/)[0]
      .split('@')
      .pop() ?? '';
  return hosts.split(',').every((host) => LOCAL_HOSTS.includes(host.replace(/:\d+$/, '')));
}

interface Request {
  uri: string;
  reset: boolean;
  remote: boolean;
  password?: string;
}

/** What the seed may do on this database. Throws rather than touch a live one by accident. */
export function seedOptions({ uri, reset, remote, password }: Request): { reset: boolean; password: string } {
  if (isLocalDatabase(uri)) return { reset, password: password || DEMO_PASSWORD };
  if (reset) throw new Error('--reset erases accounts and jobs: refused on a database that is not local.');
  if (!remote) throw new Error('This database is not local. Add --remote to put demo data in it.');
  if (!password || password.length < MIN_PASSWORD || password === DEMO_PASSWORD) {
    throw new Error(`Set SEED_PASSWORD (${MIN_PASSWORD} characters or more): demo accounts online need their own.`);
  }
  return { reset: false, password };
}
