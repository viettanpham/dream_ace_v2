import { isPublicBuild } from './firebase';

let override: boolean | null = null;

export function setServerModeForTests(value: boolean | null): void {
  override = value;
}

/**
 * True in the public web build: accounts, saves and config live on the Dream Ace server.
 * Dev and AI Studio builds have no server and keep their old local / Firebase tools.
 */
export function isServerMode(): boolean {
  return override ?? isPublicBuild();
}
