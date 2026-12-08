import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Crop,
  FileImage,
  RefreshCw,
  RotateCw,
  Sparkles,
  SwitchCamera,
  Upload,
} from 'lucide-react';
import {
  fileToDataUrl,
  processStudyImage,
  type CropInsets,
} from '../lib/imageUtils';
import type { FlashcardItem, GeneratedDeckDraft } from '../types';

interface ScanViewProps {
  initialMode: 'camera' | 'upload';
  onDeckGenerated: (draft: GeneratedDeckDraft) => void;
}

type ScanStage = 'capture' | 'preview' | 'analyzing';

const CROP_PRESETS: Array<{ label: string; crop: CropInsets }> = [
  { label: 'Full Page', crop: { top: 0, right: 0, bottom: 0, left: 0 } },
  { label: 'Center Focus', crop: { top: 8, right: 8, bottom: 8, left: 8 } },
  { label: 'Tight Notes', crop: { top: 14, right: 12, bottom: 14, left: 12 } },
];

export const ScanView: React.FC<ScanViewProps> = ({
  initialMode,
  onDeckGenerated,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [stage, setStage] = useState<ScanStage>('capture');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraState, setCameraState] = useState<'initializing' | 'ready' | 'error'>('initializing');
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [crop, setCrop] = useState<CropInsets>({ top: 0, right: 0, bottom: 0, left: 0 });
  const [showCropControls, setShowCropControls] = useState(false);
  const [customSubject, setCustomSubject] = useState('');

  const [analysisStep, setAnalysisStep] = useState(0);
  const [apiError, setApiError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraState('initializing');
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('error');
      setCameraError(
        'Live camera access is unavailable in this browser context. Upload a photo or use the sample study notes below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCameraState('ready');
    } catch (err) {
      setCameraState('error');
      const domErr = err as { name?: string };
      if (domErr?.name === 'NotAllowedError' || domErr?.name === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission was denied. Allow camera access in your browser settings, or upload an image from your device.'
        );
      } else if (domErr?.name === 'NotFoundError' || domErr?.name === 'DevicesNotFoundError') {
        setCameraError(
          'No camera was detected on this device. Upload a textbook or note photo from your gallery instead.'
        );
      } else {
        setCameraError(
          'Unable to start the camera right now. Try retrying or uploading an image from your gallery.'
        );
      }
    }
  }, [facingMode, stopCamera]);

  useEffect(() => {
    if (stage === 'capture') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [stage, startCamera, stopCamera]);

  useEffect(() => {
    if (initialMode === 'upload') {
      const t = setTimeout(() => fileInputRef.current?.click(), 180);
      return () => clearTimeout(t);
    }
  }, [initialMode]);

  useEffect(() => {
    if (stage !== 'analyzing') return;
    setAnalysisStep(0);
    const t1 = setTimeout(() => setAnalysisStep(1), 1600);
    const t2 = setTimeout(() => setAnalysisStep(2), 3400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [stage]);

  const handleSnapPhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera frame is not ready yet. Wait a moment and try again.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setRawImageUrl(dataUrl);
    setRotationDeg(0);
    setCrop({ top: 0, right: 0, bottom: 0, left: 0 });
    setApiError(null);
    setStage('preview');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      setRawImageUrl(dataUrl);
      setRotationDeg(0);
      setCrop({ top: 0, right: 0, bottom: 0, left: 0 });
      setApiError(null);
      setStage('preview');
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to load image.');
    }
  };

  const handleLoadSampleNotes = async () => {
    setApiError(null);
    try {
      const resp = await fetch('/src/assets/images/sample_biology_notes_1796694047936.jpg');
      if (!resp.ok) throw new Error('Sample notes image could not be loaded.');
      const blob = await resp.blob();
      const file = new File([blob], 'sample_biology_notes.jpg', { type: 'image/jpeg' });
      const dataUrl = await fileToDataUrl(file);
      setRawImageUrl(dataUrl);
      setRotationDeg(0);
      setCrop({ top: 0, right: 0, bottom: 0, left: 0 });
      setCustomSubject('Biology');
      setStage('preview');
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to open sample notes.');
    }
  };

  const handleRetake = () => {
    setRawImageUrl(null);
    setApiError(null);
    setRotationDeg(0);
    setCrop({ top: 0, right: 0, bottom: 0, left: 0 });
    setStage('capture');
  };

  const handleGenerateFlashcards = async () => {
    if (!rawImageUrl) {
      setApiError('No image selected. Please capture or upload a study photo first.');
      return;
    }
    setApiError(null);
    setStage('analyzing');

    try {
      const processed = await processStudyImage(rawImageUrl, rotationDeg, crop);

      const response = await fetch('/api/flashcards/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: processed.analysisBase64,
          mimeType: processed.mimeType,
          customSubject: customSubject.trim(),
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          payload?.error || 'Could not generate flashcards from this image. Please try again.'
        );
      }

      const flashcards: FlashcardItem[] = Array.isArray(payload.flashcards)
        ? payload.flashcards.map((c: Record<string, unknown>, idx: number) => ({
            id: `draft_${Date.now()}_${idx}`,
            orderIndex: idx,
            question: String(c.question || ''),
            answer: String(c.answer || ''),
            category: String(c.category || payload.subject || 'Key Concept'),
            questionFormat: (c.questionFormat as FlashcardItem['questionFormat']) || 'Concept',
            difficulty: (c.difficulty as FlashcardItem['difficulty']) || 'Medium',
            reviewStatus: 'unreviewed',
            uncertainTextNote: String(c.uncertainTextNote || ''),
          }))
        : [];

      if (flashcards.length === 0) {
        throw new Error('No flashcards could be extracted. Please capture a clearer page.');
      }

      onDeckGenerated({
        topic: String(payload.topic || 'Scanned Notes'),
        subject: String(payload.subject || customSubject || 'General Study'),
        topicSummary: String(payload.topicSummary || ''),
        hasSufficientContent: Boolean(payload.hasSufficientContent),
        insufficientSourceNote: String(payload.insufficientSourceNote || ''),
        sourceImageDataUrl: processed.analysisDataUrl,
        sourceThumbnailDataUrl: processed.thumbnailDataUrl,
        sourceMimeType: processed.mimeType,
        flashcards,
      });
    } catch (err) {
      const msg =
        err instanceof TypeError
          ? 'Internet connection error while contacting AI service. Check your connection and retry.'
          : err instanceof Error
            ? err.message
            : 'Flashcard generation failed.';
      setApiError(msg);
      setStage('preview');
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">AI Note Scanner</h1>
          <p className="text-sm text-slate-400">
            {stage === 'capture' && 'Frame your textbook page or handwritten notes inside the viewfinder'}
            {stage === 'preview' && 'Inspect, rotate, or crop your photo before generating 20 flashcards'}
            {stage === 'analyzing' && 'Analyzing your notes with vision AI'}
          </p>
        </div>

        {stage === 'capture' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSampleNotes}
              className="min-h-[44px] px-4 rounded-xl bg-[#191D3D] border border-white/15 text-xs sm:text-sm font-medium text-sky-200 hover:bg-white/10 flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FileImage className="w-4 h-4 text-sky-300" />
              <span>Try Sample Notes</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 rounded-xl bg-[#191D3D] border border-white/15 text-xs sm:text-sm font-medium text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              <span>Gallery</span>
            </button>
          </div>
        )}
      </div>

      {/* Stage 1: Live Camera Capture */}
      {stage === 'capture' && (
        <div className="bg-[#11142D] border border-white/10 rounded-3xl overflow-hidden">
          <div className="relative aspect-[3/4] sm:aspect-[16/10] max-h-[64vh] w-full bg-[#060814] flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${cameraState === 'ready' ? 'opacity-100' : 'opacity-0'}`}
            />

            {/* Viewfinder framing corners */}
            {cameraState === 'ready' && (
              <div className="pointer-events-none absolute inset-6 sm:inset-10 border border-white/20 rounded-2xl">
                <div className="absolute -top-px -left-px w-6 h-6 border-t-2 border-l-2 border-sky-400 rounded-tl-xl" />
                <div className="absolute -top-px -right-px w-6 h-6 border-t-2 border-r-2 border-sky-400 rounded-tr-xl" />
                <div className="absolute -bottom-px -left-px w-6 h-6 border-b-2 border-l-2 border-violet-400 rounded-bl-xl" />
                <div className="absolute -bottom-px -right-px w-6 h-6 border-b-2 border-r-2 border-violet-400 rounded-br-xl" />
              </div>
            )}

            {cameraState === 'initializing' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="w-10 h-10 rounded-full border-2 border-violet-400 border-t-transparent animate-spin" />
                <p className="text-sm text-slate-300">Starting device camera...</p>
              </div>
            )}

            {cameraState === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center max-w-md mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-white">Camera Unavailable</h2>
                  <p className="text-sm text-slate-300 leading-relaxed">{cameraError}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="min-h-[44px] px-4 rounded-xl bg-[#191D3D] border border-white/15 text-sm font-medium text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Retry Camera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-sm font-semibold text-white flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload Photo</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Camera Control Bar */}
          <div className="p-4 sm:p-5 bg-[#0D1025] border-t border-white/10 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[48px] px-4 rounded-xl bg-[#191D3D] border border-white/10 text-xs sm:text-sm font-medium text-slate-200 hover:bg-white/10 flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-sky-300" />
              <span>Upload</span>
            </button>

            <button
              type="button"
              onClick={handleSnapPhoto}
              disabled={cameraState !== 'ready'}
              aria-label="Capture note photo"
              className="w-16 h-16 rounded-full bg-gradient-to-tr from-violet-600 to-blue-500 p-1 shadow-lg shadow-violet-600/35 disabled:opacity-40 active:scale-95 transition-transform cursor-pointer flex items-center justify-center"
            >
              <span className="w-full h-full rounded-full border-2 border-white/90 flex items-center justify-center">
                <Camera className="w-6 h-6 text-white" />
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
              }
              className="min-h-[48px] px-4 rounded-xl bg-[#191D3D] border border-white/10 text-xs sm:text-sm font-medium text-slate-200 hover:bg-white/10 flex items-center gap-2 cursor-pointer"
            >
              <SwitchCamera className="w-4 h-4 text-violet-300" />
              <span className="hidden sm:inline">Flip</span>
            </button>
          </div>
        </div>
      )}

      {/* Stage 2: Preview, Rotate, Crop & Explicit Submit */}
      {stage === 'preview' && rawImageUrl && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-[#11142D] border border-white/10 rounded-3xl p-4 space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-[#060814] aspect-[3/4] max-h-[60vh] flex items-center justify-center">
              <img
                src={rawImageUrl}
                alt="Captured study notes preview"
                referrerPolicy="no-referrer"
                className="max-w-full max-h-full object-contain transition-transform duration-200"
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  clipPath: `inset(${crop.top}% ${crop.right}% ${crop.bottom}% ${crop.left}%)`,
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRotationDeg((r) => (r + 90) % 360)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#191D3D] border border-white/10 text-xs sm:text-sm font-medium text-slate-100 hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                >
                  <RotateCw className="w-4 h-4 text-sky-300" />
                  <span>Rotate 90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCropControls((v) => !v)}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-2 cursor-pointer transition-colors ${
                    showCropControls
                      ? 'bg-violet-600/25 border-violet-400/50 text-white'
                      : 'bg-[#191D3D] border-white/10 text-slate-100 hover:bg-white/10'
                  }`}
                >
                  <Crop className="w-4 h-4 text-violet-300" />
                  <span>Crop Frame</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleRetake}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#191D3D] border border-white/10 text-xs sm:text-sm font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                Retake Photo
              </button>
            </div>

            {showCropControls && (
              <div className="rounded-2xl bg-[#0B0E23] border border-white/10 p-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {CROP_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setCrop(preset.crop)}
                      className="min-h-[38px] px-3 rounded-lg bg-[#191D3D] border border-white/10 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs text-slate-300">
                  <label className="space-y-1">
                    <span className="flex justify-between">
                      <span>Top Trim</span>
                      <span className="font-mono-nums">{crop.top}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={crop.top}
                      onChange={(e) => setCrop((c) => ({ ...c, top: Number(e.target.value) }))}
                      className="w-full accent-violet-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="flex justify-between">
                      <span>Bottom Trim</span>
                      <span className="font-mono-nums">{crop.bottom}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={crop.bottom}
                      onChange={(e) => setCrop((c) => ({ ...c, bottom: Number(e.target.value) }))}
                      className="w-full accent-violet-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="flex justify-between">
                      <span>Left Trim</span>
                      <span className="font-mono-nums">{crop.left}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={crop.left}
                      onChange={(e) => setCrop((c) => ({ ...c, left: Number(e.target.value) }))}
                      className="w-full accent-violet-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="flex justify-between">
                      <span>Right Trim</span>
                      <span className="font-mono-nums">{crop.right}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={crop.right}
                      onChange={(e) => setCrop((c) => ({ ...c, right: Number(e.target.value) }))}
                      className="w-full accent-violet-500"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Right Submit Card */}
          <div className="lg:col-span-5 bg-[#11142D] border border-white/10 rounded-3xl p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-white">Ready for AI Analysis</h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Make sure the text or handwriting is upright and legible. Our AI will extract up to 20 grounded flashcards directly from this page.
              </p>
            </div>

            {apiError && (
              <div role="alert" className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 space-y-3">
                <div className="flex items-start gap-2.5 text-rose-200 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{apiError}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateFlashcards}
                    className="min-h-[40px] px-3.5 rounded-xl bg-rose-500/20 text-rose-100 text-xs font-semibold hover:bg-rose-500/30 cursor-pointer"
                  >
                    Retry Analysis
                  </button>
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="min-h-[40px] px-3.5 rounded-xl bg-white/10 text-slate-100 text-xs font-semibold hover:bg-white/15 cursor-pointer"
                  >
                    Retake Photo
                  </button>
                </div>
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">
                Subject Hint (optional)
              </span>
              <input
                type="text"
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder="e.g., Biology, Organic Chemistry, World History"
                maxLength={80}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </label>

            <button
              type="button"
              onClick={handleGenerateFlashcards}
              className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-violet-600 to-blue-600 text-white font-semibold text-base flex items-center justify-center gap-2.5 shadow-lg shadow-violet-600/30 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Sparkles className="w-5 h-5" />
              <span>Generate Flashcards</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[44px] rounded-xl bg-[#191D3D] border border-white/10 text-sm font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              Choose a Different Image
            </button>
          </div>
        </div>
      )}

      {/* Stage 3: AI Processing Animation */}
      {stage === 'analyzing' && (
        <div className="bg-[#11142D] border border-white/10 rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto space-y-6">
          <div className="relative w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-violet-600/30 to-blue-600/30 border border-violet-400/30 flex items-center justify-center">
            <Sparkles className="w-9 h-9 text-sky-300 animate-pulse" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Generating your flashcards
            </h2>
            <p className="text-sm text-slate-400">
              Analyzing your uploaded study page without inventing outside facts.
            </p>
          </div>

          <div className="space-y-2.5 text-left max-w-xs mx-auto">
            {[
              'Reading text, diagrams, and handwriting',
              'Extracting definitions and key concepts',
              'Organizing 20 study flashcards',
            ].map((label, idx) => {
              const done = analysisStep > idx;
              const active = analysisStep === idx;
              return (
                <div
                  key={label}
                  className={`flex items-center gap-3 text-sm ${
                    done ? 'text-emerald-300' : active ? 'text-white font-medium' : 'text-slate-500'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-xs shrink-0 ${
                      done
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : active
                          ? 'bg-violet-500/30 text-violet-200'
                          : 'bg-white/5 text-slate-500'
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                  </span>
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
