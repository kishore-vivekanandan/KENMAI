/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { submitRecoveryRequest } from '@/app/auth/actions';
import { updateRecoveryStatus, mergeAccounts, searchProfileByEmailOrName, resolveAndMerge, findAccountByEmail } from '@/app/admin/recovery/actions';
import * as supabaseServer from '@/lib/supabase/server';
import { auth } from '@/auth';

// ── Mocks ─────────────────────────────────────────────────────────────────────

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

// ── Thenable-self Supabase mock ───────────────────────────────────────────────

/* eslint-disable @typescript-eslint/no-explicit-any */
let resolveWith: unknown = { error: null };
const mockSingle = vi.fn();
const mockMaybeSingle = vi.fn();
const mockUpsert = vi.fn();
const mockRpc = vi.fn();
const mockGteResolution = vi.fn();

const self: any = {};

function wireChain() {
  for (const m of [
    "from", "select", "insert", "update", "delete",
    "eq", "neq", "or", "is", "gt", "order", "limit", "ilike", "in",
  ]) {
    self[m] = vi.fn().mockReturnValue(self);
  }
  self.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(resolveWith).then(onFulfilled, onRejected);
  self.gte = vi.fn().mockImplementation(() => mockGteResolution());
  self.single = mockSingle;
  self.maybeSingle = mockMaybeSingle;
  self.upsert = mockUpsert;
  self.rpc = mockRpc;
}

wireChain();

vi.mock("@/lib/supabase/server", () => ({ 
  createClient: () => self,
  createClient: () => self, // Just in case it's called createClient or createServerClient
}));

// In case it is referred as createServerClient
(supabaseServer.createClient as any) = () => self;

// ── Helpers ───────────────────────────────────────────────────────────────────

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

function setAdmin() {
  vi.mocked(auth).mockResolvedValue({ user: { id: "admin-1" } } as any);
  vi.stubEnv("KAENMAI_ADMIN_PROFILE_ID", "admin-1");
}

function setRateCount(n: number) {
  mockGteResolution.mockResolvedValueOnce({ count: n, error: null });
}

beforeEach(() => {
  vi.clearAllMocks();
  setAdmin();
  resolveWith = { error: null };
  wireChain();
  mockSingle.mockResolvedValue({ data: { id: "req-1" }, error: null });
  mockMaybeSingle.mockResolvedValue({ data: null, error: null });
  mockUpsert.mockResolvedValue({ error: null });
  mockRpc.mockResolvedValue({ data: [], error: null });
  mockGteResolution.mockResolvedValue({ count: 0, error: null });
  revalidatePath.mockReset();
});

describe('Account Recovery Integration', () => {
  describe('submitRecoveryRequest', () => {
    it('should successfully submit a recovery request', async () => {
      // The final call .select() in submitRecoveryRequest will resolve to resolveWith
      resolveWith = { data: [{ id: 'req-1' }], error: null };

      const formData = new FormData();
      formData.append('requestedEmail', 'test@example.com');
      formData.append('contactEmail', 'contact@example.com');
      formData.append('fullName', 'Test User');
      formData.append('proofText', 'I lost my account');

      const result = await submitRecoveryRequest(undefined, formData);
      expect(result.success).toBeDefined();
      expect(self.from).toHaveBeenCalledWith('recovery_requests');
    });

    it('should fail when required fields are missing', async () => {
      const formData = new FormData(); // Empty
      const result = await submitRecoveryRequest(undefined, formData);
      expect(result.error).toBe('All fields are required.');
    });

    it('should handle rate limiting', async () => {
      setRateCount(100); // Assume 100 is above limit
      const formData = new FormData();
      formData.append('requestedEmail', 'spam@example.com');
      formData.append('contactEmail', 'contact@example.com');
      formData.append('fullName', 'Test User');
      formData.append('proofText', 'I lost my account');

      const result = await submitRecoveryRequest(undefined, formData);
      expect(result.error).toBeDefined();
      expect(result.error).toMatch(/too fast/i);
    });
  });

  describe('Admin Recovery Actions', () => {
    it('should return Unauthorized if not admin', async () => {
      setUnauthenticated();
      const result = await updateRecoveryStatus('req-123', 'approved', 'Verified');
      expect(result.error).toBe('Unauthorized');
    });

    it('should update recovery request status', async () => {
      resolveWith = { error: null };

      const result = await updateRecoveryStatus('req-123', 'approved', 'Verified identity');
      expect(result.success).toBe(true);
      expect(self.from).toHaveBeenCalledWith('recovery_requests');
      expect(revalidatePath).toHaveBeenCalledWith('/admin/recovery');
    });

    it('should merge two accounts successfully', async () => {
      mockRpc.mockResolvedValueOnce({ data: true, error: null });
      resolveWith = { error: null };

      const result = await mergeAccounts('old-id', 'new-id', 'req-123');
      expect(result.success).toBe(true);
      expect(mockRpc).toHaveBeenCalledWith('merge_user_accounts', {
        p_old_user_id: 'old-id',
        p_new_user_id: 'new-id',
      });
      expect(revalidatePath).toHaveBeenCalledWith('/admin/recovery');
    });

    it('should return error if old and new user IDs are the same', async () => {
      const result = await mergeAccounts('same-id', 'same-id', 'req-123');
      expect(result.error).toBe('Old and new user IDs must be different.');
    });

    it('should return error if merge RPC fails', async () => {
      mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'RPC failed' } });
      const result = await mergeAccounts('old-id', 'new-id', 'req-123');
      expect(result.error).toBe('RPC failed');
    });

    it('should return error if merge RPC returns no data', async () => {
      mockRpc.mockResolvedValueOnce({ data: null, error: null });
      const result = await mergeAccounts('old-id', 'new-id', 'req-123');
      expect(result.error).toBe('Merge failed: No result returned from database.');
    });
  });

  describe('searchProfileByEmailOrName', () => {
    it('should return Unauthorized if not admin', async () => {
      setUnauthenticated();
      const result = await searchProfileByEmailOrName('someone@example.com');
      expect(result).toEqual({ error: 'Unauthorized' });
    });

    it('should require a non-empty query', async () => {
      const result = await searchProfileByEmailOrName('   ');
      expect(result).toEqual({ error: 'Enter an email or name to search.' });
    });

    it('should return the matched account with its profile display name', async () => {
      mockMaybeSingle
        .mockResolvedValueOnce({ data: { id: 'user-9', email: 'jane@example.com', name: 'Jane N' }, error: null })
        .mockResolvedValueOnce({ data: { display_name: 'Jane Doe' }, error: null });

      const result = await searchProfileByEmailOrName('jane');
      expect(result).toEqual({ result: { id: 'user-9', email: 'jane@example.com', display_name: 'Jane Doe' } });
      expect(self.from).toHaveBeenCalledWith('authjs_users');
    });

    it('should report when no account matches', async () => {
      mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
      const result = await searchProfileByEmailOrName('ghost@example.com');
      expect(result).toEqual({ error: 'No account found for that email or name.' });
    });
  });

  describe('findAccountByEmail', () => {
    it('should return Unauthorized if not admin', async () => {
      setUnauthenticated();
      const result = await findAccountByEmail('someone@example.com');
      expect(result).toEqual({ error: 'Unauthorized' });
    });

    it('should return a null result (not an error) when no account uses the email', async () => {
      mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
      const result = await findAccountByEmail('nobody@example.com');
      expect(result).toEqual({ result: null });
    });

    it('should return a null result for an empty email without querying', async () => {
      const result = await findAccountByEmail('  ');
      expect(result).toEqual({ result: null });
    });

    it('should resolve the matching account with its display name', async () => {
      mockMaybeSingle
        .mockResolvedValueOnce({ data: { id: 'user-3', email: 'contact@example.com', name: 'Contact N' }, error: null })
        .mockResolvedValueOnce({ data: { display_name: 'Contact Name' }, error: null });

      const result = await findAccountByEmail('contact@example.com');
      expect(result).toEqual({ result: { id: 'user-3', email: 'contact@example.com', display_name: 'Contact Name' } });
    });
  });

  describe('resolveAndMerge', () => {
    it('should return Unauthorized if not admin', async () => {
      setUnauthenticated();
      const result = await resolveAndMerge('req-1', 'lost@example.com', 'new-id');
      expect(result).toEqual({ error: 'Unauthorized' });
    });

    it('should block the merge when no account matches the requested email', async () => {
      mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
      const result = await resolveAndMerge('req-1', 'lost@example.com', 'new-id');
      expect(result).toEqual({ error: 'No existing account found for lost@example.com.' });
    });

    it('should resolve the old id and delegate to the merge RPC', async () => {
      mockMaybeSingle.mockResolvedValueOnce({ data: { id: 'old-id' }, error: null });
      mockRpc.mockResolvedValueOnce({ data: true, error: null });
      resolveWith = { error: null };

      const result = await resolveAndMerge('req-1', 'lost@example.com', 'new-id');
      expect(result).toEqual({ success: true });
      expect(mockRpc).toHaveBeenCalledWith('merge_user_accounts', {
        p_old_user_id: 'old-id',
        p_new_user_id: 'new-id',
      });
    });
  });
});