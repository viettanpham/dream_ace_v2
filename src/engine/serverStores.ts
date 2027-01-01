/** Cloud save and online config on the Dream Ace server (public web build). */
import { api, ApiError } from '../lib/api';
import type {
  CloudSaveChunkDoc,
  CloudSaveDoc,
  CloudStoreAdapter,
  CommitCloudSaveParams,
  CommitCloudSaveResult,
} from './cloudStore';
import {
  ConfigCloudConflictError,
  type ConfigCloudAdapter,
  type OnlineConfigDocument,
  type PublishOnlineConfigInput,
} from './configCloud';

export class ServerCloudStore implements CloudStoreAdapter {
  isConfigured(): boolean {
    return true;
  }

  async getSave(saveId: string): Promise<CloudSaveDoc | null> {
    try {
      const res = await api<{ rev: number; updatedAt: string; doc: Omit<CloudSaveDoc, 'rev'> }>(
        'GET',
        `saves/${saveId}`
      );
      return { ...res.doc, rev: res.rev, updatedAt: res.updatedAt };
    } catch (error) {
      if (error instanceof ApiError && error.code === 'not_found') return null;
      throw error;
    }
  }

  async commitSave(params: CommitCloudSaveParams): Promise<CommitCloudSaveResult> {
    try {
      const res = await api<{ rev: number; updatedAt: string }>('PUT', `saves/${params.saveId}`, {
        expectedRev: params.expectedLastKnownRev,
        doc: params.doc,
        chunks: params.chunks,
        stats: params.stats ?? undefined,
      });
      return { ok: true, rev: res.rev, updatedAt: res.updatedAt };
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.code === 'conflict') {
        return {
          ok: false,
          conflict: true,
          remoteRev: Number(error.data.rev ?? 0),
          remoteUpdatedAt: (error.data.updatedAt as string | null) ?? null,
        };
      }
      return {
        ok: false,
        conflict: false,
        code: error.code === 'verifier_mismatch' ? 'VERIFIER_MISMATCH' : 'STORE_ERROR',
        message: error.code,
      };
    }
  }

  getChunks(saveId: string): Promise<CloudSaveChunkDoc[]> {
    return api<CloudSaveChunkDoc[]>('GET', `saves/${saveId}/chunks`);
  }
}

/** Maps server errors to the codes the config screen already explains. */
function toConfigError(error: unknown): unknown {
  if (!(error instanceof ApiError)) return error;
  if (error.code === 'conflict') return new ConfigCloudConflictError(Number(error.data.rev ?? 0));
  if (error.status === 401 || error.status === 403) {
    return Object.assign(new Error(error.code), { code: 'permission-denied' });
  }
  if (error.status === 0) return Object.assign(new Error('offline'), { code: 'unavailable' });
  return error;
}

export class ServerConfigStore implements ConfigCloudAdapter {
  isConfigured(): boolean {
    return true;
  }

  async getLive(): Promise<OnlineConfigDocument | null> {
    try {
      return await api<OnlineConfigDocument | null>('GET', 'config');
    } catch (error) {
      throw toConfigError(error);
    }
  }

  async listHistory(): Promise<OnlineConfigDocument[]> {
    try {
      return await api<OnlineConfigDocument[]>('GET', 'config/history');
    } catch (error) {
      throw toConfigError(error);
    }
  }

  async publish(input: PublishOnlineConfigInput): Promise<OnlineConfigDocument> {
    try {
      return await api<OnlineConfigDocument>('POST', 'config', input);
    } catch (error) {
      throw toConfigError(error);
    }
  }
}
