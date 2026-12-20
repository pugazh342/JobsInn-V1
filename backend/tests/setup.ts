/**
 * tests/setup.ts
 * Vitest setup - hoisted mocks for Firebase Admin and Cloudinary.
 * Ensures tests run fast and deterministically offline.
 */

import { vi } from 'vitest';

const firebaseMocks = vi.hoisted(() => {
  const mockVerifyIdToken = vi.fn();
  const mockGetUser = vi.fn();
  const mockGetCustomUserClaims = vi.fn();
  const mockSetCustomUserClaims = vi.fn();

  const mockDocGet = vi.fn();
  const mockDocSet = vi.fn();
  const mockDocUpdate = vi.fn();
  const mockDoc = vi.fn(() => ({
    get: mockDocGet,
    set: mockDocSet,
    update: mockDocUpdate,
  }));

  const mockCollectionAdd = vi.fn();
  const mockCollectionGet = vi.fn();
  const mockQueryWhere = vi.fn();
  const mockQueryLimit = vi.fn();
  const mockQueryGet = vi.fn();

  const mockQuery: any = {
    where: mockQueryWhere,
    limit: mockQueryLimit,
    get: mockQueryGet,
  };
  mockQueryWhere.mockImplementation(() => mockQuery);
  mockQueryLimit.mockImplementation(() => mockQuery);

  const mockCollection = vi.fn(() => ({
    doc: mockDoc,
    add: mockCollectionAdd,
    where: mockQueryWhere,
    limit: mockQueryLimit,
    get: mockCollectionGet,
  }));

  const mockAuth = {
    verifyIdToken: mockVerifyIdToken,
    getUser: mockGetUser,
    getCustomUserClaims: mockGetCustomUserClaims,
    setCustomUserClaims: mockSetCustomUserClaims,
  };

  const mockFirestore = {
    collection: mockCollection,
  };

  const mockApp = {
    auth: () => mockAuth,
    firestore: () => mockFirestore,
  };

  return {
    mockVerifyIdToken,
    mockGetUser,
    mockGetCustomUserClaims,
    mockSetCustomUserClaims,
    mockDocGet,
    mockDocSet,
    mockDocUpdate,
    mockDoc,
    mockCollectionAdd,
    mockCollectionGet,
    mockQueryWhere,
    mockQueryLimit,
    mockQueryGet,
    mockQuery,
    mockCollection,
    mockAuth,
    mockFirestore,
    mockApp,
  };
});

vi.mock('firebase-admin', () => {
  const admin = {
    apps: [{}], // prevent initializeApp in config from running real init
    initializeApp: vi.fn(),
    app: vi.fn(() => firebaseMocks.mockApp),
    credential: {
      cert: vi.fn(),
    },
    auth: vi.fn(() => firebaseMocks.mockAuth),
    firestore: vi.fn(() => firebaseMocks.mockFirestore),
  };

  return {
    default: admin,
    ...admin,
  };
});

vi.mock('cloudinary', () => ({
  v2: {
    config: vi.fn(),
    uploader: {
      upload: vi.fn().mockResolvedValue({
        secure_url: 'https://res.cloudinary.com/test/raw/upload/v1/test.pdf',
        public_id: 'test_public_id',
      }),
      destroy: vi.fn().mockResolvedValue({ result: 'ok' }),
    },
    utils: {
      api_sign_request: vi.fn().mockReturnValue('signed'),
    },
  },
}));

(globalThis as any).__firebaseMocks = firebaseMocks;
