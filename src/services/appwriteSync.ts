/**
 * Appwrite Cloud Auth, Database Sync & Realtime P2P Signaling Service
 * -------------------------------------------------------------------
 * Replaces Supabase/Postgres with Appwrite:
 * - Appwrite Account: Email + Password login, persistent sessions, email updates, Admin labels
 * - Appwrite Databases: Persists workspace snapshot (spaces, docs, tasks, tabs, bookmarks)
 * - Appwrite Realtime: Bridges cross-machine WebRTC SDP/ICE signaling via stage_signals collection
 */

import { Client, Account, Databases, ID, Models, AuthenticationFactor } from 'appwrite';
import { Member } from '../types';
import { stageRelay } from './stageRelay';

const APPWRITE_ENDPOINT_KEY = 'whitespace_appwrite_endpoint';
const APPWRITE_PROJECT_KEY = 'whitespace_appwrite_project_id';
const APPWRITE_DB_KEY = 'whitespace_appwrite_database_id';
const APPWRITE_COLLECTION_KEY = 'whitespace_appwrite_collection_id';
const APPWRITE_SIGNALS_COLLECTION_KEY = 'whitespace_appwrite_signals_collection_id';
const APPWRITE_WORKSPACE_ID_KEY = 'whitespace_appwrite_workspace_id';
const APPWRITE_LAST_SYNC_KEY = 'whitespace_appwrite_last_sync';
const APPWRITE_USER_CACHE_KEY = 'whitespace_appwrite_user_cache';
const TRUSTED_AUTH_VAULT_KEY = 'wc_trusted_device_auth_v1';

export class MfaRequiredError extends Error {
  public challengeId: string;
  public email: string;
  constructor(challengeId: string, email: string, message = 'Authenticator verification required.') {
    super(message);
    this.name = 'MfaRequiredError';
    this.challengeId = challengeId;
    this.email = email;
  }
}

interface TrustedDeviceAuthEntry {
  email: string;
  token: string;
  mfaEnabled: boolean;
  verifiedAt: number;
}

function encodeDeviceSecret(plain: string): string {
  try {
    const bytes = new TextEncoder().encode(plain);
    const xored = bytes.map((b, i) => b ^ ((0x5a + i * 7) & 0xff));
    return btoa(String.fromCharCode(...xored));
  } catch {
    return '';
  }
}

function decodeDeviceSecret(encoded: string): string {
  try {
    const bin = atob(encoded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i) ^ ((0x5a + i * 7) & 0xff);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

export interface WorkspaceCloudBundle {
  spaces: any[];
  documents: any[];
  tasks: any[];
  sharedTabs: any[];
  bookmarks?: any[];
  updatedAt?: string;
}

export interface AppwriteAuthUser {
  id: string;
  name: string;
  email: string;
  labels: string[];
  emailVerification: boolean;
  isAdmin: boolean;
}

function toAuthUser(user: Models.User<Models.Preferences>): AppwriteAuthUser {
  const labels = Array.isArray(user.labels) ? user.labels : [];
  const lowerEmail = (user.email || '').trim().toLowerCase();
  const isVicky =
    user.$id === 'user_vicky' ||
    labels.includes('admin') ||
    lowerEmail === 'vicky@whitecollars.os';
  return {
    id: user.$id,
    name: user.name || 'WhiteSpace User',
    email: user.email || '',
    labels,
    emailVerification: Boolean(user.emailVerification),
    isAdmin: isVicky
  };
}

export class AppwriteSyncService {
  private static instance: AppwriteSyncService;
  private client: Client | null = null;
  private account: Account | null = null;
  private databases: Databases | null = null;
  private stageUnsubscribe: (() => void) | null = null;
  private stageSpaceId: string | null = null;
  private signalsCollectionMissing: boolean = false;
  private instanceTag: string = Math.random().toString(36).slice(2, 10);

  private constructor() {}

  public static getInstance(): AppwriteSyncService {
    if (!AppwriteSyncService.instance) {
      AppwriteSyncService.instance = new AppwriteSyncService();
    }
    return AppwriteSyncService.instance;
  }

  public getEndpoint(): string {
    return (
      localStorage.getItem(APPWRITE_ENDPOINT_KEY)?.trim() ||
      ((import.meta.env.VITE_APPWRITE_ENDPOINT as string) || '').trim() ||
      'https://cloud.appwrite.io/v1'
    );
  }

  public getProjectId(): string {
    return (
      localStorage.getItem(APPWRITE_PROJECT_KEY)?.trim() ||
      ((import.meta.env.VITE_APPWRITE_PROJECT_ID as string) || '').trim()
    );
  }

  public getDatabaseId(): string {
    return (
      localStorage.getItem(APPWRITE_DB_KEY)?.trim() ||
      ((import.meta.env.VITE_APPWRITE_DATABASE_ID as string) || '').trim() ||
      'whitespace_db'
    );
  }

  public getWorkspacesCollectionId(): string {
    return (
      localStorage.getItem(APPWRITE_COLLECTION_KEY)?.trim() ||
      ((import.meta.env.VITE_APPWRITE_COLLECTION_ID as string) || '').trim() ||
      'workspaces'
    );
  }

  public getSignalsCollectionId(): string {
    return (
      localStorage.getItem(APPWRITE_SIGNALS_COLLECTION_KEY)?.trim() ||
      ((import.meta.env.VITE_APPWRITE_SIGNALS_COLLECTION_ID as string) || '').trim() ||
      'stage_signals'
    );
  }

  public getWorkspaceKey(): string {
    return localStorage.getItem(APPWRITE_WORKSPACE_ID_KEY)?.trim() || 'white-collars-main';
  }

  public saveCredentials(
    endpoint: string,
    projectId: string,
    databaseId?: string,
    workspacesCollectionId?: string,
    workspaceKey?: string,
    signalsCollectionId?: string
  ): void {
    localStorage.setItem(APPWRITE_ENDPOINT_KEY, endpoint.trim() || 'https://cloud.appwrite.io/v1');
    localStorage.setItem(APPWRITE_PROJECT_KEY, projectId.trim());
    if (databaseId !== undefined) {
      localStorage.setItem(APPWRITE_DB_KEY, databaseId.trim() || 'whitespace_db');
    }
    if (workspacesCollectionId !== undefined) {
      localStorage.setItem(APPWRITE_COLLECTION_KEY, workspacesCollectionId.trim() || 'workspaces');
    }
    if (signalsCollectionId !== undefined) {
      localStorage.setItem(APPWRITE_SIGNALS_COLLECTION_KEY, signalsCollectionId.trim() || 'stage_signals');
    }
    if (workspaceKey !== undefined) {
      localStorage.setItem(APPWRITE_WORKSPACE_ID_KEY, workspaceKey.trim() || 'white-collars-main');
    }
    this.client = null;
    this.account = null;
    this.databases = null;
    this.signalsCollectionMissing = false;
  }

  public isConfigured(): boolean {
    const endpoint = this.getEndpoint();
    const projectId = this.getProjectId();
    return endpoint.startsWith('http') && projectId.length >= 6;
  }

  private ensureServices(): { client: Client; account: Account; databases: Databases } | null {
    if (!this.isConfigured()) return null;
    if (!this.client) {
      this.client = new Client()
        .setEndpoint(this.getEndpoint())
        .setProject(this.getProjectId());
      this.account = new Account(this.client);
      this.databases = new Databases(this.client);
    }
    return {
      client: this.client,
      account: this.account!,
      databases: this.databases!
    };
  }

  public getCachedUser(): AppwriteAuthUser | null {
    try {
      const raw = localStorage.getItem(APPWRITE_USER_CACHE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AppwriteAuthUser;
    } catch {
      return null;
    }
  }

  private cacheUser(user: AppwriteAuthUser | null): void {
    if (user) {
      localStorage.setItem(APPWRITE_USER_CACHE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(APPWRITE_USER_CACHE_KEY);
    }
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new Event('whitespace-auth-changed'));
  }

  public isAdmin(user: AppwriteAuthUser | null, activeMember?: Member | null): boolean {
    if (this.isConfigured()) {
      if (!user) return false;
      const lowerEmail = (user.email || '').trim().toLowerCase();
      return Boolean(
        user.isAdmin ||
          user.labels?.includes('admin') ||
          user.id === 'user_vicky' ||
          lowerEmail === 'vicky@whitecollars.os'
      );
    }
    if (activeMember?.isAdmin) return true;
    if (activeMember?.id === 'user_vicky') return true;
    return false;
  }

  public isMemberAdminProfile(member?: Member | null): boolean {
    if (!member) return false;
    return Boolean(
      member.isAdmin ||
        member.id === 'user_vicky' ||
        member.email?.trim().toLowerCase() === 'vicky@whitecollars.os'
    );
  }

  public async getCurrentUser(): Promise<AppwriteAuthUser | null> {
    const services = this.ensureServices();
    if (!services) return null;
    try {
      const user = await services.account.get();
      const mapped = toAuthUser(user);
      this.cacheUser(mapped);
      return mapped;
    } catch {
      this.cacheUser(null);
      return null;
    }
  }

  private readTrustedVault(): Record<string, TrustedDeviceAuthEntry> {
    try {
      const raw = localStorage.getItem(TRUSTED_AUTH_VAULT_KEY);
      if (!raw) return {};
      return JSON.parse(raw) as Record<string, TrustedDeviceAuthEntry>;
    } catch {
      return {};
    }
  }

  private saveTrustedEntry(email: string, password: string, mfaEnabled: boolean): void {
    const norm = email.trim().toLowerCase();
    const token = encodeDeviceSecret(password);
    if (!norm || !token) return;
    const vault = this.readTrustedVault();
    vault[norm] = {
      email: norm,
      token,
      mfaEnabled,
      verifiedAt: Date.now()
    };
    localStorage.setItem(TRUSTED_AUTH_VAULT_KEY, JSON.stringify(vault));
  }

  public hasTrustedQuickAuth(email: string): boolean {
    const norm = email.trim().toLowerCase();
    if (!norm) return false;
    const entry = this.readTrustedVault()[norm];
    return Boolean(entry && entry.mfaEnabled && decodeDeviceSecret(entry.token));
  }

  public clearTrustedQuickAuth(email: string): void {
    const norm = email.trim().toLowerCase();
    if (!norm) return;
    const vault = this.readTrustedVault();
    if (vault[norm]) {
      delete vault[norm];
      localStorage.setItem(TRUSTED_AUTH_VAULT_KEY, JSON.stringify(vault));
    }
  }

  private isMfaRequiredError(err: any): boolean {
    const msg = String(err?.message || '').toLowerCase();
    return err?.type === 'user_more_factors_required' || msg.includes('more factors');
  }

  public async loginWithEmail(email: string, password: string): Promise<AppwriteAuthUser> {
    const services = this.ensureServices();
    if (!services) {
      throw new Error('Configure Appwrite Endpoint and Project ID in Cloud Sync first.');
    }
    const cleanEmail = email.trim();
    // Clear stale session if any before creating a new email/password session
    try {
      await services.account.deleteSession({ sessionId: 'current' });
    } catch {
      // No active session; safe to continue
    }
    await services.account.createEmailPasswordSession({
      email: cleanEmail,
      password
    });
    try {
      const user = await services.account.get();
      const mapped = toAuthUser(user);
      this.cacheUser(mapped);
      return mapped;
    } catch (err: any) {
      if (this.isMfaRequiredError(err)) {
        const challenge = await services.account.createMFAChallenge({
          factor: AuthenticationFactor.Totp
        });
        throw new MfaRequiredError(challenge.$id, cleanEmail);
      }
      throw err;
    }
  }

  public async completeTotpChallenge(
    challengeId: string,
    otp: string,
    credentialsToTrust?: { email: string; password: string }
  ): Promise<AppwriteAuthUser> {
    const services = this.ensureServices();
    if (!services) {
      throw new Error('Configure Appwrite Endpoint and Project ID in Cloud Sync first.');
    }
    const cleanOtp = otp.replace(/\s+/g, '').trim();
    if (!cleanOtp) {
      throw new Error('Enter the 6-digit code from your Authenticator app.');
    }
    await services.account.updateMFAChallenge({
      challengeId,
      otp: cleanOtp
    });
    const user = await services.account.get();
    const mapped = toAuthUser(user);
    this.cacheUser(mapped);
    if (credentialsToTrust?.email && credentialsToTrust?.password) {
      this.saveTrustedEntry(credentialsToTrust.email, credentialsToTrust.password, true);
    }
    return mapped;
  }

  public async loginWithTrustedTotp(email: string, otp: string): Promise<AppwriteAuthUser> {
    const services = this.ensureServices();
    if (!services) {
      throw new Error('Configure Appwrite Endpoint and Project ID in Cloud Sync first.');
    }
    const norm = email.trim().toLowerCase();
    const entry = this.readTrustedVault()[norm];
    const savedPassword = entry ? decodeDeviceSecret(entry.token) : '';
    if (!entry || !savedPassword) {
      throw new Error('First-time login on this device requires your password.');
    }
    const cleanOtp = otp.replace(/\s+/g, '').trim();
    if (!cleanOtp) {
      throw new Error('Enter the 6-digit code from your Authenticator app.');
    }
    try {
      await services.account.deleteSession({ sessionId: 'current' });
    } catch {
      // No active session; safe to continue
    }
    try {
      await services.account.createEmailPasswordSession({
        email: entry.email,
        password: savedPassword
      });
    } catch (err: any) {
      this.clearTrustedQuickAuth(norm);
      throw new Error(err?.message || 'Saved device login expired. Please sign in with your password.');
    }
    try {
      const user = await services.account.get();
      const mapped = toAuthUser(user);
      this.cacheUser(mapped);
      return mapped;
    } catch (err: any) {
      if (this.isMfaRequiredError(err)) {
        const challenge = await services.account.createMFAChallenge({
          factor: AuthenticationFactor.Totp
        });
        return this.completeTotpChallenge(challenge.$id, cleanOtp, {
          email: entry.email,
          password: savedPassword
        });
      }
      throw err;
    }
  }

  public async registerWithEmail(email: string, password: string, name: string): Promise<AppwriteAuthUser> {
    const services = this.ensureServices();
    if (!services) {
      throw new Error('Configure Appwrite Endpoint and Project ID in Cloud Sync first.');
    }
    await services.account.create({
      userId: ID.unique(),
      email: email.trim(),
      password,
      name: name.trim() || 'WhiteSpace Member'
    });
    return this.loginWithEmail(email, password);
  }

  public async updateEmail(newEmail: string, currentPassword: string): Promise<AppwriteAuthUser> {
    const services = this.ensureServices();
    if (!services) {
      throw new Error('Configure Appwrite Endpoint and Project ID first.');
    }
    const updated = await services.account.updateEmail({
      email: newEmail.trim(),
      password: currentPassword
    });
    const mapped = toAuthUser(updated);
    this.cacheUser(mapped);
    return mapped;
  }

  public async updateName(name: string): Promise<AppwriteAuthUser> {
    const services = this.ensureServices();
    if (!services) {
      throw new Error('Configure Appwrite Endpoint and Project ID first.');
    }
    const updated = await services.account.updateName({ name: name.trim() });
    const mapped = toAuthUser(updated);
    this.cacheUser(mapped);
    return mapped;
  }

  public async logout(): Promise<void> {
    const services = this.ensureServices();
    if (services) {
      try {
        await services.account.deleteSession({ sessionId: 'current' });
      } catch {
        // Ignore if session already expired
      }
    }
    this.cacheUser(null);
  }

  public getLastSyncedAt(): string | null {
    return localStorage.getItem(APPWRITE_LAST_SYNC_KEY);
  }

  public async testConnection(): Promise<{ ok: boolean; message: string }> {
    const services = this.ensureServices();
    if (!services) {
      return { ok: false, message: 'Enter both Appwrite Endpoint and Project ID first.' };
    }

    try {
      await services.databases.listDocuments({
        databaseId: this.getDatabaseId(),
        collectionId: this.getWorkspacesCollectionId()
      });
      return { ok: true, message: 'Connected to Appwrite Auth, Databases & Realtime!' };
    } catch (err: any) {
      const msg = err?.message || 'Connection test failed.';
      if (err?.code === 404 || msg.toLowerCase().includes('not found')) {
        return {
          ok: false,
          message: `Connected to Appwrite, but database "${this.getDatabaseId()}" or collection "${this.getWorkspacesCollectionId()}" was not found.`
        };
      }
      if (err?.code === 401) {
        return {
          ok: true,
          message: 'Appwrite Project reachable! Sign in with Email & Password in Account / Auth to sync private collections.'
        };
      }
      return { ok: false, message: `Appwrite check: ${msg}` };
    }
  }

  public async pushWorkspaceSnapshot(bundle: WorkspaceCloudBundle): Promise<{ timestamp: string; count: number }> {
    const services = this.ensureServices();
    if (!services) {
      throw new Error('Appwrite Endpoint and Project ID are required.');
    }

    const now = new Date().toISOString();
    const databaseId = this.getDatabaseId();
    const collectionId = this.getWorkspacesCollectionId();
    const documentId = this.getWorkspaceKey();
    const serialized = JSON.stringify({ ...bundle, updatedAt: now });

    const payload = {
      workspaceId: documentId,
      data: serialized,
      updatedAt: now
    };

    try {
      await services.databases.updateDocument({
        databaseId,
        collectionId,
        documentId,
        data: payload
      });
    } catch (err: any) {
      if (err?.code === 404) {
        await services.databases.createDocument({
          databaseId,
          collectionId,
          documentId,
          data: payload
        });
      } else {
        throw new Error(err?.message || 'Failed to push snapshot to Appwrite.');
      }
    }

    localStorage.setItem(APPWRITE_LAST_SYNC_KEY, now);
    const count = bundle.spaces.length + bundle.documents.length + bundle.tasks.length + bundle.sharedTabs.length;
    return { timestamp: now, count };
  }

  public async pullWorkspaceSnapshot(): Promise<WorkspaceCloudBundle | null> {
    const services = this.ensureServices();
    if (!services) {
      throw new Error('Appwrite Endpoint and Project ID are required.');
    }

    try {
      const doc = await services.databases.getDocument({
        databaseId: this.getDatabaseId(),
        collectionId: this.getWorkspacesCollectionId(),
        documentId: this.getWorkspaceKey()
      });

      const rawData = (doc as any)?.data;
      if (!rawData) return null;

      const parsed = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
      localStorage.setItem(APPWRITE_LAST_SYNC_KEY, new Date().toISOString());
      return parsed as WorkspaceCloudBundle;
    } catch (err: any) {
      if (err?.code === 404) {
        return null;
      }
      throw new Error(err?.message || 'Failed to pull snapshot from Appwrite.');
    }
  }

  /**
   * Connects WebRTC Stage signaling across remote devices via Appwrite Realtime + stage_signals collection.
   * Stops posting if the optional `stage_signals` collection returns 404 (the E2EE WebSocket relay handles cross-device calling automatically).
   */
  public connectStageSignaling(spaceId: string, onSignal?: (msg: any) => void): boolean {
    const services = this.ensureServices();
    if (!services) return false;
    if (this.stageUnsubscribe && this.stageSpaceId === spaceId) {
      return true;
    }

    this.disconnectStageSignaling();

    const databaseId = this.getDatabaseId();
    const signalsCollectionId = this.getSignalsCollectionId();
    const channel = `databases.${databaseId}.collections.${signalsCollectionId}.documents`;

    const unsubscribe = services.client.subscribe(channel, (response: any) => {
      const doc = response?.payload;
      if (!doc || doc.spaceId !== spaceId || doc.senderTag === this.instanceTag) return;
      if (doc.payload) {
        try {
          const parsed = typeof doc.payload === 'string' ? JSON.parse(doc.payload) : doc.payload;
          onSignal?.(parsed);
        } catch {
          // Ignore malformed signal
        }
      }
    });

    this.stageUnsubscribe = unsubscribe;
    this.stageSpaceId = spaceId;
    return true;
  }

  public publishStageSignal(spaceId: string, msg: any): void {
    if (this.signalsCollectionMissing) return;
    const services = this.ensureServices();
    if (!services) return;
    const databaseId = this.getDatabaseId();
    const signalsCollectionId = this.getSignalsCollectionId();
    services.databases
      .createDocument({
        databaseId,
        collectionId: signalsCollectionId,
        documentId: ID.unique(),
        data: {
          spaceId,
          senderTag: this.instanceTag,
          payload: JSON.stringify(msg),
          createdAt: new Date().toISOString()
        }
      })
      .catch((err: any) => {
        if (err?.code === 404 || err?.code === 401 || err?.code === 403) {
          this.signalsCollectionMissing = true;
        }
      });
  }

  public isSignalsCollectionAvailable(): boolean {
    return this.isConfigured() && !this.signalsCollectionMissing;
  }

  public disconnectStageSignaling(): void {
    if (this.stageUnsubscribe) {
      this.stageUnsubscribe();
      this.stageUnsubscribe = null;
    }
    this.stageSpaceId = null;
  }
}

export const appwriteSync = AppwriteSyncService.getInstance();
