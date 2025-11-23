// Configuration globale pour Jest
import '@testing-library/jest-dom'

// Mock de Supabase
jest.mock('./lib/supabaseClient', () => ({
  supabase: {
    auth: {
      getUser: jest.fn(),
      signInWithPassword: jest.fn(),
      signInWithOtp: jest.fn(),
      signOut: jest.fn(),
    },
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn(),
          order: jest.fn(() => ({
            limit: jest.fn(),
            count: jest.fn(),
          })),
        })),
        insert: jest.fn(() => ({
          select: jest.fn(() => ({
            single: jest.fn(),
          })),
        })),
        update: jest.fn(() => ({
          eq: jest.fn(),
        })),
        delete: jest.fn(() => ({
          eq: jest.fn(),
        })),
      })),
      storage: {
        from: jest.fn(() => ({
          upload: jest.fn(),
          download: jest.fn(() => Promise.resolve(new Blob())),
          remove: jest.fn(),
          getPublicUrl: jest.fn(() => ({ data: { publicUrl: 'mock-url' } })),
        })),
      },
    })),
  },
}))

// Mock de Next.js router
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  useSearchParams: () => ({
    get: jest.fn(),
  }),
}))

// Mock des icônes Lucide
jest.mock('lucide-react', () => ({
  Download: () => 'DownloadIcon',
  File: () => 'FileIcon',
  Image: () => 'ImageIcon',
  FileText: () => 'FileTextIcon',
  Trash2: () => 'Trash2Icon',
  Paperclip: () => 'PaperclipIcon',
  MessageCircle: () => 'MessageCircleIcon',
  Plus: () => 'PlusIcon',
  X: () => 'XIcon',
  ChevronDown: () => 'ChevronDownIcon',
  ChevronRight: () => 'ChevronRightIcon',
  Send: () => 'SendIcon',
  Menu: () => 'MenuIcon',
  User: () => 'UserIcon',
  LogOut: () => 'LogOutIcon',
  CheckCircle: () => 'CheckCircleIcon',
  RefreshCw: () => 'RefreshCwIcon',
}))

// Mock des composants UI shadcn/ui
jest.mock('@/components/ui/badge', () => ({
  Badge: ({ children, className, variant }) => (
    <span className={`badge ${className}`} data-variant={variant}>
      {children}
    </span>
  ),
}))

// Mock des hooks personnalisés
jest.mock('./lib/useFileUpload', () => ({
  useFileUpload: () => ({
    uploadFiles: jest.fn(),
    deleteFile: jest.fn(),
    getFilesForQuestion: jest.fn(),
    getFilesForAnswer: jest.fn(),
    getFilesForMessage: jest.fn(),
    uploading: false,
    progress: 0,
  }),
}))

// Mock des hooks de polling
jest.mock('./lib/hooks/useSmartPolling', () => ({
  useSmartPolling: jest.fn(() => ({
    isActive: true,
    intervalSeconds: 30,
  })),
}))

jest.mock('./lib/hooks/useVisibilityPolling', () => ({
  useVisibilityPolling: jest.fn(() => true),
  usePageVisibility: jest.fn(() => true),
}))

// Mock de matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(), // deprecated
    removeListener: jest.fn(), // deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
})

// Mock de IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
  constructor() {}
  observe() {
    return null
  }
  disconnect() {
    return null
  }
  unobserve() {
    return null
  }
}

// Mock de ResizeObserver
global.ResizeObserver = class ResizeObserver {
  constructor() {}
  observe() {
    return null
  }
  disconnect() {
    return null
  }
  unobserve() {
    return null
  }
}