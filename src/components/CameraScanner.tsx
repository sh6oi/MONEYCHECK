import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Flashlight,
  FlashlightOff,
  Upload,
  ZoomIn,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Sun,
  Layers,
} from 'lucide-react';
import {
  CaptureRole,
  CapturedImage,
  DenominationChoice,
  ImageQualityReport,
} from '../types/scanner';
import { DENOMINATION_MAP } from '../data/iqdReference';
import {
  analyzeCanvasQuality,
  analyzeImageDataUrlQuality,
  createThumbnail,
} from '../utils/imageAnalysis';

interface CameraScannerProps {
  role: CaptureRole;
  title: string;
  instruction: string;
  selectedDenomination: DenominationChoice;
  isTiltStep?: boolean;
  existingTilt1?: CapturedImage | null;
  onCaptureComplete: (image: CapturedImage) => void;
  onTiltBothComplete?: (tilt1: CapturedImage, tilt2: CapturedImage) => void;
}

const DEFAULT_GUIDE_RATIO = 2.18;

export function CameraScanner({
  role,
  title,
  instruction,
  selectedDenomination,
  isTiltStep = false,
  existingTilt1 = null,
  onCaptureComplete,
  onTiltBothComplete,
}: CameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string>('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [nativeZoomSupported, setNativeZoomSupported] = useState(false);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number; step: number }>({
    min: 1,
    max: 3,
    step: 0.1,
  });
  const [zoomLevel, setZoomLevel] = useState(1);

  const [liveQuality, setLiveQuality] = useState<ImageQualityReport | null>(null);
  const [pendingCapture, setPendingCapture] = useState<CapturedImage | null>(null);
  const [tiltCountdown, setTiltCountdown] = useState<number | null>(null);
  const [tiltFirstShot, setTiltFirstShot] = useState<CapturedImage | null>(existingTilt1);
  const [notice, setNotice] = useState<string>('');
  const [isProcessingFile, setIsProcessingFile] = useState(false);

  const guideRatio =
    selectedDenomination !== 'auto'
      ? DENOMINATION_MAP[selectedDenomination].aspectRatio
      : DEFAULT_GUIDE_RATIO;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setCameraState('idle');
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError('');
    setNotice('');
    setCameraState('starting');

    const isLocalhost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!window.isSecureContext && !isLocalhost) {
      setCameraState('error');
      setCameraError(
        'المتصفح يتطلب اتصالاً آمناً (HTTPS) لتشغيل الكاميرا المباشرة على الهاتف. يمكنك استخدام زر "رفع صورة أو الكاميرا الافتراضية" أدناه.'
      );
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('error');
      setCameraError(
        'هذا المتصفح لا يدعم تشغيل الكاميرا المباشرة. استخدم زر رفع الصورة أو التقاطها بالكاميرا الافتراضية.'
      );
      return;
    }

    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      const [track] = stream.getVideoTracks();
      if (track && typeof track.getCapabilities === 'function') {
        const caps = track.getCapabilities() as MediaTrackCapabilities & {
          torch?: boolean;
          zoom?: { min: number; max: number; step?: number };
        };
        setTorchSupported(Boolean(caps.torch));
        if (caps.zoom && typeof caps.zoom.max === 'number' && caps.zoom.max > caps.zoom.min) {
          setNativeZoomSupported(true);
          const max = Math.min(caps.zoom.max, 4);
          setZoomRange({
            min: caps.zoom.min || 1,
            max,
            step: caps.zoom.step || 0.1,
          });
          setZoomLevel(caps.zoom.min || 1);
        } else {
          setNativeZoomSupported(false);
          setZoomRange({ min: 1, max: 3, step: 0.1 });
          setZoomLevel(1);
        }
      }

      setCameraState('active');
    } catch (err: unknown) {
      setCameraState('error');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError(
          'تم رفض إذن الكاميرا. اسمح بالوصول للكاميرا من إعدادات المتصفح أو استخدم زر رفع الصورة / الكاميرا الافتراضية.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError(
          'لم يُعثر على كاميرا متصلة بهذا الجهاز. يمكنك رفع صورة واضحة للورقة النقدية للمتابعة.'
        );
      } else {
        setCameraError(
          'تعذر فتح الكاميرا المباشرة حالياً. جرّب زر "رفع صورة أو الكاميرا الافتراضية".'
        );
      }
    }
  }, [stopCamera]);

  useEffect(() => {
    setTiltFirstShot(existingTilt1);
    setPendingCapture(null);
    setNotice('');
  }, [role, existingTilt1]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Periodic lightweight live frame quality monitor (every 900ms while camera active)
  useEffect(() => {
    if (cameraState !== 'active' || pendingCapture) return;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) return;
      const canvas = document.createElement('canvas');
      const sampleW = 320;
      const sampleH = Math.round((video.videoHeight / video.videoWidth) * sampleW);
      canvas.width = sampleW;
      canvas.height = sampleH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, sampleW, sampleH);
      setLiveQuality(analyzeCanvasQuality(canvas, role));
    }, 900);

    return () => window.clearInterval(timer);
  }, [cameraState, pendingCapture, role]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) {
      setNotice('الفلاش غير مدعوم في هذا المتصفح أو الجهاز.');
      return;
    }
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
      setNotice('');
    } catch {
      setNotice('تعذر تبديل الفلاش على هذا الجهاز.');
    }
  };

  const handleZoomChange = async (value: number) => {
    setZoomLevel(value);
    if (nativeZoomSupported) {
      const track = streamRef.current?.getVideoTracks()[0];
      if (track) {
        try {
          await track.applyConstraints({
            advanced: [{ zoom: value } as MediaTrackConstraintSet],
          });
        } catch {
          // Fall back silently to visual crop zoom
        }
      }
    }
  };

  const captureFromVideo = useCallback(async (overrideRole?: CaptureRole): Promise<CapturedImage | null> => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return null;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    // Apply digital zoom crop if hardware zoom isn't active
    const cropFactor = nativeZoomSupported ? 1 : Math.max(1, zoomLevel);
    const cropW = Math.round(vw / cropFactor);
    const cropH = Math.round(vh / cropFactor);
    const sx = Math.round((vw - cropW) / 2);
    const sy = Math.round((vh - cropH) / 2);

    const canvas = document.createElement('canvas');
    canvas.width = cropW;
    canvas.height = cropH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, cropW, cropH);

    const targetRole = overrideRole ?? role;
    const quality = analyzeCanvasQuality(canvas, targetRole);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const thumbnailUrl = await createThumbnail(dataUrl);

    return {
      role: targetRole,
      dataUrl,
      thumbnailUrl,
      mimeType: 'image/jpeg',
      quality,
      capturedAt: Date.now(),
    };
  }, [nativeZoomSupported, zoomLevel, role]);

  const handleShutterClick = async () => {
    setNotice('');
    if (cameraState !== 'active') {
      await startCamera();
      return;
    }

    if (isTiltStep && !tiltFirstShot) {
      // Step 4 Tilt Test: capture shot 1 immediately, countdown 2.5s while tilting, then shot 2
      const first = await captureFromVideo('tilt1');
      if (!first) return;
      setTiltFirstShot(first);
      setTiltCountdown(3);
      let remaining = 3;
      const interval = window.setInterval(async () => {
        remaining -= 1;
        if (remaining <= 0) {
          window.clearInterval(interval);
          setTiltCountdown(null);
          const second = await captureFromVideo('tilt2');
          if (second && onTiltBothComplete) {
            stopCamera();
            onTiltBothComplete(first, second);
          } else if (second) {
            setPendingCapture(second);
          }
        } else {
          setTiltCountdown(remaining);
        }
      }, 900);
      return;
    }

    const shot = await captureFromVideo(isTiltStep ? 'tilt2' : role);
    if (!shot) return;

    if (shot.quality.status === 'rejected') {
      setPendingCapture(shot);
    } else if (isTiltStep && tiltFirstShot && onTiltBothComplete) {
      stopCamera();
      onTiltBothComplete(tiltFirstShot, shot);
    } else {
      stopCamera();
      onCaptureComplete(shot);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    setIsProcessingFile(true);
    setNotice('');

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('تعذر قراءة الملف المختار.'));
        reader.readAsDataURL(file);
      });

      const targetRole: CaptureRole =
        isTiltStep ? (tiltFirstShot ? 'tilt2' : 'tilt1') : role;
      const quality = await analyzeImageDataUrlQuality(dataUrl, targetRole);
      const thumbnailUrl = await createThumbnail(dataUrl);
      const captured: CapturedImage = {
        role: targetRole,
        dataUrl,
        thumbnailUrl,
        mimeType: file.type.startsWith('image/') ? file.type : 'image/jpeg',
        quality,
        capturedAt: Date.now(),
      };

      stopCamera();

      if (quality.status === 'rejected') {
        setPendingCapture(captured);
      } else if (isTiltStep && !tiltFirstShot) {
        setTiltFirstShot(captured);
        setNotice('تم التقاط صورة الإمالة الأولى. املِ الورقة قليلاً ثم ارفع أو التقط الصورة الثانية.');
      } else if (isTiltStep && tiltFirstShot && onTiltBothComplete) {
        onTiltBothComplete(tiltFirstShot, captured);
      } else {
        onCaptureComplete(captured);
      }
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'تعذر معالجة الصورة المختارة.');
    } finally {
      setIsProcessingFile(false);
    }
  };

  const acceptPendingAnyway = () => {
    if (!pendingCapture) return;
    if (isTiltStep && !tiltFirstShot) {
      setTiltFirstShot({ ...pendingCapture, role: 'tilt1' });
      setPendingCapture(null);
      setNotice('تم قبول الصورة الأولى. املِ الورقة الآن والتقط الصورة الثانية.');
      return;
    }
    if (isTiltStep && tiltFirstShot && onTiltBothComplete) {
      stopCamera();
      onTiltBothComplete(tiltFirstShot, { ...pendingCapture, role: 'tilt2' });
      setPendingCapture(null);
      return;
    }
    stopCamera();
    onCaptureComplete(pendingCapture);
    setPendingCapture(null);
  };

  const cssZoomScale = !nativeZoomSupported && zoomLevel > 1 ? zoomLevel : 1;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-lg font-bold text-[#111111]">{title}</h3>
        <p className="text-sm leading-relaxed text-[#52524E]">{instruction}</p>
      </div>

      {/* Pending rejected image review gate */}
      {pendingCapture ? (
        <div className="rounded-2xl border border-[#DC2626]/30 bg-white p-4 space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#DC2626] mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-[#DC2626]">جودة الصورة غير كافية قبل التحليل</p>
              <p className="text-sm text-[#111111]">{pendingCapture.quality.guidance}</p>
              <p className="text-xs text-[#52524E] tabular-nums">
                {pendingCapture.quality.issues.join(' · ')} — الحدة: {pendingCapture.quality.sharpness} · السطوع: {pendingCapture.quality.brightness}
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#E3E2DD] bg-black">
            <img
              src={pendingCapture.dataUrl}
              alt="معاينة الصورة الملتقطة"
              className="mx-auto max-h-64 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setPendingCapture(null);
                startCamera();
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#2a2a2a] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              إعادة الالتقاط بوضوح
            </button>
            <button
              type="button"
              onClick={acceptPendingAnyway}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#E3E2DD] bg-[#F8F8F6] px-4 py-2.5 text-sm font-medium text-[#111111] transition hover:bg-[#ecebe6] cursor-pointer"
            >
              استخدام الصورة رغم التحذير
            </button>
          </div>
        </div>
      ) : (
        /* Main Viewfinder */
        <div className="relative overflow-hidden rounded-2xl bg-[#111111] aspect-[4/3] sm:aspect-[16/10] w-full">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover transition-transform duration-150 ${
              cameraState === 'active' ? 'opacity-100' : 'opacity-0'
            }`}
            style={{ transform: `scale(${cssZoomScale})` }}
          />

          {/* Inactive / Error Prompt */}
          {cameraState !== 'active' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-white scan-grid">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5C400] text-[#111111]">
                {role === 'backlight' ? (
                  <Sun className="h-7 w-7" />
                ) : isTiltStep ? (
                  <Layers className="h-7 w-7" />
                ) : (
                  <Camera className="h-7 w-7" />
                )}
              </div>
              <div className="max-w-sm space-y-1.5">
                <p className="text-base font-bold">
                  {cameraState === 'starting'
                    ? 'جاري فتح الكاميرا الخلفية…'
                    : cameraState === 'error'
                      ? 'تعذر تشغيل الكاميرا المباشرة'
                      : 'جاهز لبدء التصوير'}
                </p>
                {cameraError ? (
                  <p className="text-xs leading-relaxed text-[#FCA5A5]">{cameraError}</p>
                ) : (
                  <p className="text-xs leading-relaxed text-white/75">
                    ضع الورقة النقدية داخل الإطار التوجيهي المستطيل بزاوية مستقيمة وإضاءة واضحة.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={startCamera}
                  disabled={cameraState === 'starting'}
                  className="flex min-h-[48px] items-center gap-2 rounded-xl bg-[#F5C400] px-5 py-2.5 text-sm font-bold text-[#111111] transition hover:bg-[#E0B200] active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Camera className="h-4 w-4" />
                  فتح الكاميرا الخلفية
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-white/20 cursor-pointer whitespace-nowrap"
                >
                  <Upload className="h-4 w-4" />
                  رفع صورة أو الكاميرا الافتراضية
                </button>
              </div>
            </div>
          )}

          {/* Active Camera Overlay Frame + Controls */}
          {cameraState === 'active' && (
            <>
              {/* Aspect-ratio guide overlay */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-5 sm:p-8">
                <div
                  className="relative w-full max-w-[92%] rounded-lg border-2 border-[#F5C400] shadow-[0_0_0_9999px_rgba(0,0,0,0.42)] transition-all duration-200"
                  style={{ aspectRatio: `${guideRatio}` }}
                >
                  {/* Crisp corner marks */}
                  <span className="absolute -top-0.5 -right-0.5 h-5 w-5 border-t-4 border-r-4 border-white rounded-tr-sm" />
                  <span className="absolute -top-0.5 -left-0.5 h-5 w-5 border-t-4 border-l-4 border-white rounded-tl-sm" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 border-b-4 border-r-4 border-white rounded-br-sm" />
                  <span className="absolute -bottom-0.5 -left-0.5 h-5 w-5 border-b-4 border-l-4 border-white rounded-bl-sm" />

                  <div className="absolute -top-7 right-0 left-0 flex items-center justify-between text-[11px] font-bold text-[#F5C400]">
                    <span>
                      {selectedDenomination === 'auto'
                        ? 'وضع التعرف التلقائي'
                        : `إطار فئة ${DENOMINATION_MAP[selectedDenomination].titleAr}`}
                    </span>
                    <span className="tabular-nums text-white/90" dir="ltr">
                      {guideRatio.toFixed(2)}:1
                    </span>
                  </div>
                </div>
              </div>

              {/* Top camera controls */}
              <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold backdrop-blur-md transition cursor-pointer ${
                    torchOn
                      ? 'bg-[#F5C400] text-[#111111]'
                      : 'bg-black/60 text-white border border-white/20 hover:bg-black/75'
                  }`}
                  aria-label={torchOn ? 'إطفاء الفلاش' : 'تشغيل الفلاش'}
                >
                  {torchOn ? <Flashlight className="h-4 w-4" /> : <FlashlightOff className="h-4 w-4" />}
                  <span className="hidden sm:inline">{torchOn ? 'إطفاء الفلاش' : 'الفلاش'}</span>
                </button>

                {/* Live Quality Indicator */}
                {liveQuality && (
                  <div
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold backdrop-blur-md ${
                      liveQuality.status === 'good'
                        ? 'bg-[#15803D]/90 text-white'
                        : liveQuality.status === 'warning'
                          ? 'bg-[#F5C400]/95 text-[#111111]'
                          : 'bg-[#DC2626]/90 text-white'
                    }`}
                  >
                    {liveQuality.status === 'good' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate max-w-[180px] sm:max-w-xs">
                      {liveQuality.status === 'good' ? 'صورة واضحة وجاهزة' : liveQuality.guidance}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={stopCamera}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-white/20 bg-black/60 px-3 text-xs font-medium text-white backdrop-blur-md hover:bg-black/75 cursor-pointer"
                >
                  إغلاق
                </button>
              </div>

              {/* Tilt Countdown Overlay */}
              {tiltCountdown !== null && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-white">
                  <span className="text-5xl font-extrabold tabular-nums text-[#F5C400]">
                    {tiltCountdown}
                  </span>
                  <p className="mt-2 text-sm font-bold">
                    أمِل الورقة ببطء نحو الضوء الآن لالتقاط الصورة الثانية…
                  </p>
                </div>
              )}

              {/* Bottom Zoom Bar */}
              <div className="absolute bottom-3 right-3 left-3 flex items-center gap-3 rounded-xl bg-black/65 px-3 py-2 backdrop-blur-md">
                <ZoomIn className="h-4 w-4 shrink-0 text-[#F5C400]" />
                <input
                  type="range"
                  min={zoomRange.min}
                  max={zoomRange.max}
                  step={zoomRange.step}
                  value={zoomLevel}
                  onChange={(e) => handleZoomChange(Number(e.target.value))}
                  aria-label="التقريب الرقمي"
                  className="h-2 w-full accent-[#F5C400] cursor-pointer"
                />
                <span className="w-10 text-left text-xs font-bold text-white tabular-nums" dir="ltr">
                  {zoomLevel.toFixed(1)}x
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tilt step status indicator */}
      {isTiltStep && tiltFirstShot && !pendingCapture && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F5C400] bg-[#FEF9C3]/45 px-4 py-3 text-xs text-[#111111]">
          <div className="flex items-center gap-2.5">
            <img
              src={tiltFirstShot.thumbnailUrl}
              alt="لقطة الإمالة الأولى"
              className="h-10 w-16 rounded-md object-cover border border-black/15"
              referrerPolicy="no-referrer"
            />
            <span className="font-bold">تم حفظ اللقطة الأولى — أمِل الورقة ثم التقط اللقطة الثانية.</span>
          </div>
          <button
            type="button"
            onClick={() => setTiltFirstShot(null)}
            className="text-xs font-bold text-[#DC2626] hover:underline shrink-0 cursor-pointer"
          >
            إعادة
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#E3E2DD] bg-white px-3.5 py-2.5 text-xs font-medium text-[#111111]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#DC2626]" />
          <span>{notice}</span>
        </div>
      )}

      {/* Action Buttons Row (thumb-friendly >= 48px) */}
      {!pendingCapture && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleShutterClick}
            disabled={tiltCountdown !== null || isProcessingFile}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#111111] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#2a2a2a] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            <Camera className="h-5 w-5 text-[#F5C400]" />
            {tiltCountdown !== null
              ? 'جاري التقاط الصورة الثانية…'
              : cameraState === 'active'
                ? isTiltStep && !tiltFirstShot
                  ? 'ابدأ التقاط صورتي الإمالة (3 ثوانٍ)'
                  : isTiltStep && tiltFirstShot
                    ? 'التقط صورة الإمالة الثانية'
                    : 'التقاط الصورة الآن'
                : 'تشغيل الكاميرا والالتقاط'}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessingFile}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[#111111]/20 bg-white px-4 py-3 text-sm font-bold text-[#111111] transition hover:bg-[#F3F2EE] disabled:opacity-60 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            {isProcessingFile ? 'جاري قراءة الصورة…' : 'رفع صورة أو الكاميرا الافتراضية'}
          </button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="sr-only"
      />
    </div>
  );
}
