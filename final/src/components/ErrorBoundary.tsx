import { Component, type ErrorInfo, type ReactNode } from 'react';
import { signOut } from 'firebase/auth';
import { auth, firebaseConfig, type FirestoreErrorInfo } from '../firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  quotaExceeded: boolean;
  upgradeUrl: string | null;
}

function parseFirestoreError(rawMessage: string): {
  friendlyMessage: string;
  quotaExceeded: boolean;
  upgradeUrl: string | null;
} {
  let innerError = rawMessage;
  try {
    const parsed = JSON.parse(rawMessage) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string') {
      innerError = parsed.error;
    }
  } catch {
    // Plain error message
  }

  const isFreeDailyQuota =
    innerError.includes('Free daily') && innerError.includes('(free tier database)');
  const isGenericQuota = innerError.includes('Quota exceeded');

  if (isFreeDailyQuota || isGenericQuota) {
    const upgradeUrl = isFreeDailyQuota
      ? `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`
      : 'https://firebase.google.com/pricing#cloud-firestore';
    return {
      friendlyMessage:
        'Firestore free-tier daily quota was exceeded. Quota resets daily at midnight Pacific time.',
      quotaExceeded: true,
      upgradeUrl,
    };
  }

  if (innerError.toLowerCase().includes('missing or insufficient permissions')) {
    return {
      friendlyMessage:
        'You do not have permission to access this workspace data. Verify your signed-in Google account or ask the shop owner to grant branch staff access.',
      quotaExceeded: false,
      upgradeUrl: null,
    };
  }

  return {
    friendlyMessage: innerError || 'An unexpected application error occurred.',
    quotaExceeded: false,
    upgradeUrl: null,
  };
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
    quotaExceeded: false,
    upgradeUrl: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const parsed = parseFirestoreError(error.message);
    return {
      hasError: true,
      message: parsed.friendlyMessage,
      quotaExceeded: parsed.quotaExceeded,
      upgradeUrl: parsed.upgradeUrl,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleSignOut = async () => {
    try {
      await signOut(auth);
    } finally {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-slate-900">
              {this.state.quotaExceeded ? 'Database Quota Reached' : 'Sync Error Encountered'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{this.state.message}</p>
          </div>

          {this.state.upgradeUrl && (
            <p className="text-xs text-slate-500 break-all">
              Firebase console:{' '}
              <a
                href={this.state.upgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="text-teal-700 underline underline-offset-2"
              >
                {this.state.upgradeUrl}
              </a>
            </p>
          )}

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
            >
              Reload App
            </button>
            <button
              type="button"
              onClick={this.handleSignOut}
              className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }
}
