import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, QrCode, Share2, Smartphone, WifiOff, X } from 'lucide-react';
import QRCode from 'qrcode';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showMobileModal, setShowMobileModal] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.origin : ''
  );
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!showMobileModal) return;
    let cancelled = false;
    fetch('/api/app-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((info: { appUrl?: string | null; sharedUrl?: string | null } | null) => {
        if (cancelled || !info) return;
        const resolved = info.appUrl || window.location.origin;
        setPublicUrl(resolved);
      })
      .catch(() => {
        // Keep current window.location.origin
      });
    return () => {
      cancelled = true;
    };
  }, [showMobileModal]);

  useEffect(() => {
    if (!showMobileModal || !publicUrl) return;
    let cancelled = false;
    QRCode.toDataURL(publicUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: '#050810',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [showMobileModal, publicUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'RIDER X — Smart Riding Companion',
          text: 'Open and install RIDER X on your phone:',
          url: publicUrl,
        });
      } catch {
        // User canceled share
      }
    } else {
      handleCopy();
    }
  };

  if (isInstalled) return null;

  return (
    <>
      <div className="flex items-center gap-1.5 shrink-0">
        {isInstallable && (
          <button
            type="button"
            onClick={install}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--rx-accent)',
              color: '#050810',
            }}
          >
            <Download className="w-4 h-4" />
            <span>{compact ? 'Install' : 'Install RIDER X App'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowMobileModal(true)}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 rx-surface-2 transition-transform active:scale-[0.98]"
          title="Open mobile link & QR code to install on phone"
        >
          <Smartphone className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
          <span>{compact ? 'Mobile' : isIOS ? 'Install on Phone' : 'Mobile Link & Install'}</span>
        </button>
      </div>

      {showMobileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="rx-panel w-full max-w-md rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5" style={{ color: 'var(--rx-accent)' }} />
                <h3 className="text-lg font-bold font-display">Open & Install on Mobile</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl rx-surface-2"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {qrDataUrl && (
              <div className="flex flex-col items-center gap-2 py-2">
                <div className="rounded-2xl bg-white p-3 shadow-md">
                  <img
                    src={qrDataUrl}
                    alt="QR code to open RIDER X on mobile"
                    className="w-44 h-44"
                  />
                </div>
                <span className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                  Scan with your phone camera to open RIDER X directly
                </span>
              </div>
            )}

            <div className="rx-surface-2 rounded-xl p-3 space-y-2">
              <div className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                Public App Link
              </div>
              <div className="text-xs font-mono-telemetry break-all select-all">
                {publicUrl}
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex-1 min-h-[42px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[42px] px-4 rounded-xl text-xs font-semibold rx-panel inline-flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={install}
                className="w-full min-h-[48px] rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2"
                style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
              >
                <Download className="w-4 h-4" />
                <span>Install Now on This Device</span>
              </button>
            )}

            <div className="space-y-2 text-xs" style={{ color: 'var(--rx-muted)' }}>
              <div className="font-bold" style={{ color: 'var(--rx-text)' }}>
                How to Install as a Mobile App (PWA):
              </div>
              <div>
                <strong style={{ color: 'var(--rx-text)' }}>Android (Chrome):</strong> Open the link above, tap the{' '}
                <span className="font-mono-telemetry">⋮</span> menu, then tap{' '}
                <strong style={{ color: 'var(--rx-text)' }}>Install app</strong> or{' '}
                <strong style={{ color: 'var(--rx-text)' }}>Add to Home screen</strong>.
              </div>
              <div>
                <strong style={{ color: 'var(--rx-text)' }}>iPhone / iPad (Safari):</strong> Open the link in Safari, tap{' '}
                <strong style={{ color: 'var(--rx-text)' }}>Share</strong>, then tap{' '}
                <strong style={{ color: 'var(--rx-text)' }}>Add to Home Screen</strong>.
              </div>
              <div className="pt-1">
                Note: Ensure your AI Studio app is shared/deployed (via the AI Studio Share button) so the public link is accessible outside your logged-in browser.
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-lg whitespace-nowrap">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode · Cached Kerala cameras & local logs active</span>
    </div>
  );
};
