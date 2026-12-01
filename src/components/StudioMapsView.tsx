import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  LocateFixed,
  MapPin,
  MessageSquare,
  Mic,
  Search,
  Send,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  generateImageApi,
  generateVideoApi,
  mapsGroundApi,
  searchGroundApi,
  sendBrainChatApi,
  transcribeAudioApi,
  type BrainModel,
  type ChatTurnMessage,
  type GroundedMapsResponse,
  type GroundedSearchResponse,
  type ImageAspectRatio,
  type ImageGenerationResult,
  type ImageResolutionSize,
  type ThinkingMode,
  type VideoAspectRatio,
  type VideoGenerationResult,
} from '../lib/brainClient.ts';

type StudioTab = 'chat' | 'maps' | 'audio' | 'image' | 'video';

interface MapPointOfInterest {
  id: string;
  label: string;
  subtitle: string;
  position: { lat: number; lng: number };
  variant: 'hub' | 'user' | 'pin';
}

const DEFAULT_MAP_POINTS: MapPointOfInterest[] = [
  {
    id: 'hub_sf',
    label: 'San Francisco Bay Node',
    subtitle: 'Primary Pacific Telemetry & Maps Grounding Origin',
    position: { lat: 37.7749, lng: -122.4194 },
    variant: 'hub',
  },
  {
    id: 'hub_nyc',
    label: 'New York Cyber Ops Hub',
    subtitle: 'Financial Sector SOC & Threat Correlation Region',
    position: { lat: 40.7128, lng: -74.006 },
    variant: 'hub',
  },
  {
    id: 'hub_ldn',
    label: 'London EMEA Gateway',
    subtitle: 'European Infrastructure & Identity Recovery Node',
    position: { lat: 51.5072, lng: -0.1276 },
    variant: 'hub',
  },
];

const SYSTEM_PRESETS: Array<{ label: string; prompt: string }> = [
  {
    label: 'General Intelligence',
    prompt:
      'You are the GENESIS Brain conversational intelligence assistant. Provide concise, accurate, evidence-backed engineering and analytical answers.',
  },
  {
    label: 'Systems Architect',
    prompt:
      'You are a Principal Distributed Systems Architect. Reason rigorously about consistency, failure modes, latency budgets, and trade-offs.',
  },
  {
    label: 'Cyber & Defense Advisor',
    prompt:
      'You are a defensive cybersecurity advisor for Cyber Fortress X. Prioritize least privilege, NIST PQC readiness, and non-disruptive remediation.',
  },
  {
    label: 'Phoenix Recovery Guide',
    prompt:
      'You are an official account recovery advisor. Never ask for passwords or OTP codes; always direct users to official provider recovery portals.',
  },
];

const IMAGE_ASPECT_RATIOS: ImageAspectRatio[] = [
  '1:1',
  '16:9',
  '9:16',
  '4:3',
  '3:4',
  '4:1',
  '1:4',
  '8:1',
  '1:8',
];

const IMAGE_SIZES: ImageResolutionSize[] = ['1K', '2K', '4K'];

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function readBinaryAsBase64(file: File): Promise<{ dataBase64: string; mimeType: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}".`));
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const commaIndex = dataUrl.indexOf(',');
      const dataBase64 = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl;
      resolve({
        dataBase64,
        mimeType: file.type || 'application/octet-stream',
        dataUrl,
      });
    };
    reader.readAsDataURL(file);
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to encode recorded audio.'));
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const commaIndex = dataUrl.indexOf(',');
      resolve(commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl);
    };
    reader.readAsDataURL(blob);
  });
}

function InteractivePinMarker({
  poi,
  selected,
  onSelect,
  onClose,
}: {
  poi: MapPointOfInterest;
  selected: boolean;
  onSelect: () => void;
  onClose: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const pinColors =
    poi.variant === 'user'
      ? { background: '#059669', glyphColor: '#ffffff', borderColor: '#047857' }
      : poi.variant === 'pin'
        ? { background: '#d97706', glyphColor: '#ffffff', borderColor: '#b45309' }
        : { background: '#2563eb', glyphColor: '#ffffff', borderColor: '#1d4ed8' };

  return (
    <>
      <AdvancedMarker ref={markerRef} position={poi.position} onClick={onSelect}>
        <Pin {...pinColors} />
      </AdvancedMarker>
      {selected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose}>
          <div className="p-1 max-w-xs text-xs text-slate-900 space-y-1">
            <div className="font-semibold">{poi.label}</div>
            <div className="text-slate-600">{poi.subtitle}</div>
            <div className="font-mono text-[11px] text-slate-500">
              {poi.position.lat.toFixed(4)}, {poi.position.lng.toFixed(4)}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface StudioMapsViewProps {
  hasApiKeyConfigured: boolean;
  onSendToWorkbench: (intentText: string) => void;
}

export function StudioMapsView({ hasApiKeyConfigured, onSendToWorkbench }: StudioMapsViewProps) {
  const [activeStudio, setActiveStudio] = useState<StudioTab>('chat');

  // --- 1. Multi-Turn Chatbot State ---
  const [chatModel, setChatModel] = useState<BrainModel>('gemini-4-hydrogen');
  const [chatThinking, setChatThinking] = useState<ThinkingMode>('balanced');
  const [systemInstruction, setSystemInstruction] = useState<string>(SYSTEM_PRESETS[0].prompt);
  const [chatHistory, setChatHistory] = useState<ChatTurnMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Voice dictation inside Chat
  const [isDictatingChat, setIsDictatingChat] = useState(false);
  const chatRecorderRef = useRef<MediaRecorder | null>(null);
  const chatChunksRef = useRef<Blob[]>([]);

  // --- 2. Maps & Grounding State ---
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
    lat: 37.7749,
    lng: -122.4194,
  });
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [inspectedPin, setInspectedPin] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>('hub_sf');
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const [mapsQuery, setMapsQuery] = useState(
    'Find highly rated specialty coffee shops and coworking spaces nearby'
  );
  const [mapsResult, setMapsResult] = useState<GroundedMapsResponse | null>(null);
  const [mapsLoading, setMapsLoading] = useState(false);
  const [mapsError, setMapsError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState(
    'Latest NIST post-quantum cryptography ML-KEM standard status'
  );
  const [searchResult, setSearchResult] = useState<GroundedSearchResponse | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // --- 3. Audio Transcription State ---
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioPrompt, setAudioPrompt] = useState(
    'Transcribe this audio verbatim, preserving technical terms and punctuation.'
  );
  const [audioTranscript, setAudioTranscript] = useState('');
  const [audioMeta, setAudioMeta] = useState<{ model: string; mimeType: string } | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // --- 4. Image Studio State ---
  const [imagePrompt, setImagePrompt] = useState(
    'Isometric architectural illustration of a clean modular glass data center surrounded by coastal pine trees, crisp daylight'
  );
  const [imageUpload, setImageUpload] = useState<{
    name: string;
    mimeType: string;
    dataBase64: string;
    previewUrl: string;
  } | null>(null);
  const [imageAspectRatio, setImageAspectRatio] = useState<ImageAspectRatio>('16:9');
  const [imageSize, setImageSize] = useState<ImageResolutionSize>('1K');
  const [imageSearchGrounding, setImageSearchGrounding] = useState(false);
  const [imageResult, setImageResult] = useState<ImageGenerationResult | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  // --- 5. Video Studio State ---
  const [videoPrompt, setVideoPrompt] = useState(
    'Smooth aerial camera glide slowly orbiting a sunlit glass research pavilion over ocean waves, cinematic natural lighting'
  );
  const [videoAspectRatio, setVideoAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [videoSeedImage, setVideoSeedImage] = useState<{
    name: string;
    mimeType: string;
    dataBase64: string;
    previewUrl: string;
  } | null>(null);
  const [videoResult, setVideoResult] = useState<VideoGenerationResult | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, chatLoading]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (chatRecorderRef.current && chatRecorderRef.current.state !== 'inactive') {
        chatRecorderRef.current.stop();
      }
    };
  }, []);

  // --- Chat Handlers ---
  const handleSendChat = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const message = chatInput.trim();
    if (!message || chatLoading) return;

    setChatError(null);
    setChatInput('');
    const priorHistory = [...chatHistory];
    setChatHistory((prev) => [...prev, { role: 'user', text: message }]);
    setChatLoading(true);

    try {
      const res = await sendBrainChatApi({
        model: chatModel,
        thinkingMode: chatThinking,
        systemInstruction,
        history: priorHistory,
        message,
      });
      setChatHistory((prev) => [...prev, { role: 'model', text: res.reply }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Chat turn failed.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleToggleChatDictation = async () => {
    if (isDictatingChat) {
      chatRecorderRef.current?.stop();
      setIsDictatingChat(false);
      return;
    }

    setChatError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setChatError('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chatChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chatChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chatChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) return;
        try {
          setChatLoading(true);
          const dataBase64 = await blobToBase64(blob);
          const transcribed = await transcribeAudioApi({
            dataBase64,
            mimeType: blob.type || 'audio/webm',
          });
          setChatInput((prev) => (prev ? `${prev} ${transcribed.transcript}` : transcribed.transcript));
        } catch (err) {
          setChatError(err instanceof Error ? err.message : 'Voice dictation transcription failed.');
        } finally {
          setChatLoading(false);
        }
      };
      chatRecorderRef.current = recorder;
      recorder.start();
      setIsDictatingChat(true);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Microphone access denied.');
    }
  };

  // --- Maps & Grounding Handlers ---
  const handleUseMyLocation = () => {
    setGeoStatus(null);
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation API unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setUserLocation({ latitude: lat, longitude: lng });
        setMapCenter({ lat, lng });
        setSelectedMarkerId('user_loc');
        setGeoStatus(`Locked coordinates: ${lat}, ${lng}`);
      },
      (err) => {
        setGeoStatus(err.message || 'Location permission was declined.');
      },
      { timeout: 8000 }
    );
  };

  const handleRunMapsGround = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapsQuery.trim()) return;
    setMapsLoading(true);
    setMapsError(null);
    try {
      const effectiveCoords = userLocation
        ? userLocation
        : inspectedPin
          ? { latitude: inspectedPin.lat, longitude: inspectedPin.lng }
          : undefined;
      const res = await mapsGroundApi(mapsQuery.trim(), effectiveCoords);
      setMapsResult(res);
    } catch (err) {
      setMapsError(err instanceof Error ? err.message : 'Google Maps grounding failed.');
    } finally {
      setMapsLoading(false);
    }
  };

  const handleRunSearchGround = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await searchGroundApi(searchQuery.trim());
      setSearchResult(res);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Google Search grounding failed.');
    } finally {
      setSearchLoading(false);
    }
  };

  // --- Audio Transcription Studio Handlers ---
  const handleStartRecording = async () => {
    setAudioError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setAudioError('MediaRecorder microphone capture is unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) return;
        setAudioLoading(true);
        try {
          const dataBase64 = await blobToBase64(blob);
          const result = await transcribeAudioApi({
            dataBase64,
            mimeType: blob.type || 'audio/webm',
            prompt: audioPrompt,
          });
          setAudioTranscript(result.transcript);
          setAudioMeta({ model: result.model, mimeType: result.mimeType });
        } catch (err) {
          setAudioError(err instanceof Error ? err.message : 'Audio transcription failed.');
        } finally {
          setAudioLoading(false);
        }
      };

      mediaRecorderRef.current = recorder;
      setRecordingSeconds(0);
      recorder.start();
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Microphone permission denied.');
    }
  };

  const handleStopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const handleAudioFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 14_000_000) {
      setAudioError('Audio file exceeds the 14 MB limit.');
      return;
    }
    setAudioError(null);
    setAudioLoading(true);
    try {
      const { dataBase64, mimeType } = await readBinaryAsBase64(file);
      const effectiveMime = mimeType.startsWith('audio/') ? mimeType : 'audio/mpeg';
      const result = await transcribeAudioApi({
        dataBase64,
        mimeType: effectiveMime,
        prompt: audioPrompt,
      });
      setAudioTranscript(result.transcript);
      setAudioMeta({ model: result.model, mimeType: result.mimeType });
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Uploaded audio transcription failed.');
    } finally {
      setAudioLoading(false);
    }
  };

  // --- Image Studio Handlers ---
  const handleImageFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setImageError('Please select a valid image file (PNG, JPEG, WebP).');
      return;
    }
    if (file.size > 10_000_000) {
      setImageError('Reference image must be under 10 MB.');
      return;
    }
    try {
      const { dataBase64, mimeType, dataUrl } = await readBinaryAsBase64(file);
      setImageUpload({ name: file.name, mimeType, dataBase64, previewUrl: dataUrl });
      setImageError(null);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Could not read image.');
    }
  };

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imagePrompt.trim()) return;
    setImageLoading(true);
    setImageError(null);
    try {
      const res = await generateImageApi({
        prompt: imagePrompt.trim(),
        imageBase64: imageUpload?.dataBase64,
        imageMimeType: imageUpload?.mimeType,
        aspectRatio: imageAspectRatio,
        imageSize,
        useSearchGrounding: imageSearchGrounding,
      });
      setImageResult(res);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Image generation failed.');
    } finally {
      setImageLoading(false);
    }
  };

  // --- Video Studio Handlers ---
  const handleVideoSeedSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setVideoError('Please select a valid image file to animate.');
      return;
    }
    if (file.size > 10_000_000) {
      setVideoError('Starting image must be under 10 MB.');
      return;
    }
    try {
      const { dataBase64, mimeType, dataUrl } = await readBinaryAsBase64(file);
      setVideoSeedImage({ name: file.name, mimeType, dataBase64, previewUrl: dataUrl });
      setVideoError(null);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Could not read starting frame.');
    }
  };

  const handleGenerateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoPrompt.trim()) return;
    setVideoLoading(true);
    setVideoError(null);
    try {
      const res = await generateVideoApi({
        prompt: videoPrompt.trim(),
        imageBase64: videoSeedImage?.dataBase64,
        imageMimeType: videoSeedImage?.mimeType,
        aspectRatio: videoAspectRatio,
      });
      setVideoResult(res);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Video generation failed.');
    } finally {
      setVideoLoading(false);
    }
  };

  const mapPois: MapPointOfInterest[] = [
    ...DEFAULT_MAP_POINTS,
    ...(userLocation
      ? [
          {
            id: 'user_loc',
            label: 'Your Browser Location',
            subtitle: 'Attached to Maps Grounding retrievalConfig',
            position: { lat: userLocation.latitude, lng: userLocation.longitude },
            variant: 'user' as const,
          },
        ]
      : []),
    ...(inspectedPin
      ? [
          {
            id: 'inspected_pin',
            label: 'Inspected Coordinate Pin',
            subtitle: 'Selected by clicking map canvas',
            position: inspectedPin,
            variant: 'pin' as const,
          },
        ]
      : []),
  ];

  return (
    <div className="flex-1 min-w-0 p-6 lg:p-8 space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Multimodal, Maps &amp; Grounding Studio
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Live multi-turn Gemini chat, interactive Google Maps Platform exploration with Search &amp;
            Maps grounding, voice transcription, and image/video synthesis connected to GENESIS BRAIN.
          </p>
        </div>
        {!hasApiKeyConfigured && (
          <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
            GEMINI_API_KEY not detected. Configure it in Settings &gt; Secrets to run live inference.
          </p>
        )}
      </div>

      {/* Sub-Studio Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
        {(
          [
            { id: 'chat', label: 'Multi-Turn Chat', icon: MessageSquare },
            { id: 'maps', label: 'Google Maps & Grounding', icon: Compass },
            { id: 'audio', label: 'Audio Transcription', icon: Mic },
            { id: 'image', label: 'Image Studio (Paid Key)', icon: ImageIcon },
            { id: 'video', label: 'Video Studio (Paid Key)', icon: Film },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeStudio === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveStudio(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. MULTI-TURN CHATBOT */}
      {activeStudio === 'chat' && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column: System Prompt & Model Config */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 h-fit">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Session Configuration
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Maintains multi-turn history and system role instructions across messages.
              </p>
            </div>

            <div>
              <label htmlFor="chat-model" className="block text-xs font-medium text-slate-700 mb-1">
                Model
              </label>
              <select
                id="chat-model"
                value={chatModel}
                onChange={(e) => setChatModel(e.target.value as BrainModel)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              >
                <option value="gemini-4-hydrogen">gemini-4-hydrogen (Default)</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Fast)</option>
                <option value="gemini-4-neon">gemini-4-neon (Paid Key · STEM)</option>
                <option value="gemini-4-carbon">gemini-4-carbon (Paid Key · Deep Audit)</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1">Thinking Level</span>
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-md">
                {(['fast', 'balanced', 'high', 'xhigh'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setChatThinking(t)}
                    className={`py-1 text-[11px] font-medium rounded cursor-pointer ${
                      chatThinking === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {t.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="chat-system" className="text-xs font-medium text-slate-700">
                  System Instruction
                </label>
                <span className="text-[11px] font-mono text-slate-400">
                  {chatHistory.length} turn(s)
                </span>
              </div>
              <div className="flex flex-wrap gap-1 mb-2">
                {SYSTEM_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setSystemInstruction(preset.prompt)}
                    className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <textarea
                id="chat-system"
                rows={4}
                value={systemInstruction}
                onChange={(e) => setSystemInstruction(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setChatHistory([]);
                  setChatError(null);
                }}
                disabled={chatHistory.length === 0}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-red-600 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Thread
              </button>
              {chatHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const lastUser = [...chatHistory].reverse().find((m) => m.role === 'user');
                    const summaryIntent = lastUser?.text ?? chatHistory[chatHistory.length - 1].text;
                    onSendToWorkbench(summaryIntent);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded cursor-pointer"
                >
                  <span>Dispatch to Brain</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Right column: Scrollable Conversation */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg flex flex-col h-[560px]">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-900">
                Multi-Turn Gemini Conversation
              </div>
              <span className="font-mono text-xs text-slate-500">{chatModel}</span>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {chatHistory.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-2 text-slate-500">
                  <MessageSquare className="w-6 h-6 text-slate-300" />
                  <p className="text-sm font-medium text-slate-700">Start a persistent dialogue</p>
                  <p className="text-xs max-w-md">
                    Every turn sends your prior conversation history and system role instruction to
                    the server-side Gemini Chat SDK.
                  </p>
                </div>
              ) : (
                chatHistory.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`rounded-md p-3.5 text-sm leading-relaxed border ${
                      msg.role === 'user'
                        ? 'bg-blue-50/70 border-blue-200 text-slate-900 ml-6'
                        : 'bg-slate-50 border-slate-200 text-slate-800 mr-6'
                    }`}
                  >
                    <div className="text-[11px] font-mono uppercase tracking-wide text-slate-500 mb-1">
                      {msg.role === 'user' ? 'Operator' : `GENESIS · ${chatModel}`}
                    </div>
                    <div className="whitespace-pre-wrap">{msg.text}</div>
                  </div>
                ))
              )}
              {chatLoading && (
                <div className="text-xs font-mono text-slate-500 px-2">Generating response...</div>
              )}
              <div ref={chatEndRef} />
            </div>

            {chatError && (
              <div className="mx-5 mb-2 px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded">
                {chatError}
              </div>
            )}

            <form
              onSubmit={handleSendChat}
              className="p-4 border-t border-slate-200 flex items-end gap-2 bg-slate-50/60"
            >
              <button
                type="button"
                onClick={handleToggleChatDictation}
                title={isDictatingChat ? 'Stop voice dictation' : 'Dictate via gemini-3.5-transcribe'}
                className={`p-2.5 rounded-md border transition-colors shrink-0 cursor-pointer ${
                  isDictatingChat
                    ? 'border-red-500 bg-red-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {isDictatingChat ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <textarea
                rows={2}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendChat();
                  }
                }}
                placeholder="Ask a follow-up question or dictate via microphone..."
                className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-md shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </section>
      )}

      {/* 2. GOOGLE MAPS PLATFORM & GROUNDING */}
      {activeStudio === 'maps' && (
        <section className="space-y-6">
          {/* Interactive Map Canvas */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Interactive Google Map &amp; Coordinate Anchor
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click the map to drop an anchor pin or attach your browser geolocation to Maps
                  Grounding queries.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>Use My Location</span>
                </button>
                {DEFAULT_MAP_POINTS.map((hub) => (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => {
                      setMapCenter(hub.position);
                      setSelectedMarkerId(hub.id);
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    {hub.label.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {(geoStatus || inspectedPin) && (
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded px-3 py-2">
                {geoStatus && <span>{geoStatus}</span>}
                {inspectedPin && (
                  <span>
                    Inspected Pin: {inspectedPin.lat.toFixed(5)}, {inspectedPin.lng.toFixed(5)}
                  </span>
                )}
              </div>
            )}

            {mapsApiKey ? (
              <div className="h-[420px] w-full rounded-md overflow-hidden border border-slate-200">
                <APIProvider apiKey={mapsApiKey} libraries={['marker']}>
                  <GoogleMap
                    style={{ width: '100%', height: '100%' }}
                    center={mapCenter}
                    defaultZoom={11}
                    mapId="DEMO_MAP_ID"
                    gestureHandling="greedy"
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    onClick={(ev) => {
                      const latLng = ev.detail.latLng;
                      if (latLng) {
                        setInspectedPin({ lat: latLng.lat, lng: latLng.lng });
                        setSelectedMarkerId('inspected_pin');
                      }
                    }}
                  >
                    {mapPois.map((poi) => (
                      <InteractivePinMarker
                        key={poi.id}
                        poi={poi}
                        selected={selectedMarkerId === poi.id}
                        onSelect={() => setSelectedMarkerId(poi.id)}
                        onClose={() => setSelectedMarkerId(null)}
                      />
                    ))}
                  </GoogleMap>
                </APIProvider>
              </div>
            ) : (
              <div className="h-[240px] w-full rounded-md border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-6 text-center space-y-2">
                <MapPin className="w-6 h-6 text-slate-400" />
                <div className="text-sm font-medium text-slate-700">
                  Interactive Google Maps key is not present in runtime environment
                </div>
                <p className="text-xs text-slate-500 max-w-md">
                  Google Maps Grounding and Search Grounding below still operate server-side via
                  your Gemini API configuration.
                </p>
              </div>
            )}
          </div>

          {/* Grounding Side-by-Side: Google Maps Grounding + Google Search Grounding */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Maps Grounding */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Google Maps Grounding (gemini-4-hydrogen)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Retrieves place details, Maps URLs, and review snippets grounded by Google Maps.
                </p>
              </div>

              <form onSubmit={handleRunMapsGround} className="space-y-3">
                <textarea
                  rows={2}
                  value={mapsQuery}
                  onChange={(e) => setMapsQuery(e.target.value)}
                  placeholder="Ask about places, neighborhoods, hospitals, EV chargers..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-slate-500">
                    {userLocation
                      ? `Using browser coords (${userLocation.latitude}, ${userLocation.longitude})`
                      : inspectedPin
                        ? `Using pin (${inspectedPin.lat.toFixed(3)}, ${inspectedPin.lng.toFixed(3)})`
                        : 'Global query (no local coords)'}
                  </span>
                  <button
                    type="submit"
                    disabled={mapsLoading || !mapsQuery.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {mapsLoading ? 'Querying Maps...' : 'Run Maps Grounding'}
                  </button>
                </div>
              </form>

              {mapsError && (
                <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded">
                  {mapsError}
                </div>
              )}

              {mapsResult && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
                    {mapsResult.summary || 'Grounded Maps response completed.'}
                  </div>
                  {mapsResult.places.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-700">
                        Google Maps Grounded Places ({mapsResult.places.length})
                      </div>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                        {mapsResult.places.map((place, idx) => (
                          <div key={`${place.uri}-${idx}`} className="p-3 space-y-1 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900">{place.title}</span>
                              {isSafeHttpUrl(place.uri) && (
                                <a
                                  href={place.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-blue-600 hover:underline shrink-0"
                                >
                                  <span>Open in Maps</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                            {place.reviewSnippets && place.reviewSnippets.length > 0 && (
                              <ul className="text-[11px] text-slate-600 space-y-0.5">
                                {place.reviewSnippets.map((snippet, sIdx) => (
                                  <li key={sIdx}>&ldquo;{snippet}&rdquo;</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Search Grounding */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Google Search Grounding (gemini-4-hydrogen)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Retrieves current verified web facts and clickable citation URLs.
                </p>
              </div>

              <form onSubmit={handleRunSearchGround} className="space-y-3">
                <textarea
                  rows={2}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Query live web knowledge..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={searchLoading || !searchQuery.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <Search className="w-3.5 h-3.5" />
                    {searchLoading ? 'Searching Web...' : 'Run Search Grounding'}
                  </button>
                </div>
              </form>

              {searchError && (
                <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded">
                  {searchError}
                </div>
              )}

              {searchResult && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
                    {searchResult.summary}
                  </div>
                  {searchResult.sources.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-700">
                        Verified Web Sources ({searchResult.sources.length})
                      </div>
                      <div className="flex flex-col gap-1.5 text-xs">
                        {searchResult.sources
                          .filter((src) => isSafeHttpUrl(src.uri))
                          .map((src, i) => (
                            <a
                              key={`${src.uri}-${i}`}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-blue-600 hover:underline truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{src.title}</span>
                            </a>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 3. AUDIO TRANSCRIPTION STUDIO */}
      {activeStudio === 'audio' && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Audio Transcription Studio (gemini-3.5-transcribe)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Record directly from your microphone or upload an audio clip for high-accuracy
                speech transcription.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">Model: gemini-3.5-transcribe</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-4">
              <div>
                <label htmlFor="audio-prompt" className="block text-xs font-medium text-slate-700 mb-1">
                  Transcription Instruction
                </label>
                <input
                  id="audio-prompt"
                  type="text"
                  value={audioPrompt}
                  onChange={(e) => setAudioPrompt(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={handleStartRecording}
                    disabled={audioLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-md cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                    <span>Start Microphone Recording</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span className="tabular-nums">Stop &amp; Transcribe ({recordingSeconds}s)</span>
                  </button>
                )}

                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Audio File</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              {audioLoading && (
                <div className="text-xs font-mono text-slate-600">
                  Transcribing audio via gemini-3.5-transcribe...
                </div>
              )}

              {audioError && (
                <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded">
                  {audioError}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Transcript Output</span>
                {audioMeta && (
                  <span className="text-[11px] font-mono text-slate-500">
                    {audioMeta.mimeType} · {audioMeta.model}
                  </span>
                )}
              </div>
              <textarea
                rows={7}
                value={audioTranscript}
                onChange={(e) => setAudioTranscript(e.target.value)}
                placeholder="Transcribed speech will appear here..."
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              {audioTranscript && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(audioTranscript);
                      setCopiedTranscript(true);
                      setTimeout(() => setCopiedTranscript(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    {copiedTranscript ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedTranscript ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChatInput(audioTranscript);
                      setActiveStudio('chat');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                  >
                    <span>Insert into Chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToWorkbench(audioTranscript)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded cursor-pointer"
                  >
                    <span>Send to Brain Workbench</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 4. IMAGE GENERATION & EDITING STUDIO */}
      {activeStudio === 'image' && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Image Creation &amp; Editing Studio (gemini-nano-banana-2.1)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Generate fresh imagery from prompts or upload an existing photo to apply edits.
                Requires a billing-enabled GEMINI_API_KEY in Settings &gt; Secrets.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">Model: gemini-nano-banana-2.1</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleGenerateImage} className="space-y-4">
              <div>
                <label htmlFor="image-prompt" className="block text-xs font-medium text-slate-700 mb-1">
                  Prompt / Edit Instruction
                </label>
                <textarea
                  id="image-prompt"
                  rows={3}
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="image-ar" className="block text-xs font-medium text-slate-700 mb-1">
                    Aspect Ratio
                  </label>
                  <select
                    id="image-ar"
                    value={imageAspectRatio}
                    onChange={(e) => setImageAspectRatio(e.target.value as ImageAspectRatio)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                  >
                    {IMAGE_ASPECT_RATIOS.map((ar) => (
                      <option key={ar} value={ar}>
                        {ar}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="image-size" className="block text-xs font-medium text-slate-700 mb-1">
                    Resolution
                  </label>
                  <select
                    id="image-size"
                    value={imageSize}
                    onChange={(e) => setImageSize(e.target.value as ImageResolutionSize)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                  >
                    {IMAGE_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-slate-700">
                    Optional Reference Image (for Editing)
                  </span>
                  {imageUpload && (
                    <button
                      type="button"
                      onClick={() => setImageUpload(null)}
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      Clear Image
                    </button>
                  )}
                </div>
                {imageUpload ? (
                  <div className="flex items-center gap-3 p-2 border border-slate-200 rounded-md bg-slate-50">
                    <img
                      src={imageUpload.previewUrl}
                      alt={imageUpload.name}
                      className="w-16 h-16 object-cover rounded border border-slate-200"
                    />
                    <div className="min-w-0 text-xs">
                      <div className="font-medium text-slate-800 truncate">{imageUpload.name}</div>
                      <div className="font-mono text-slate-500">{imageUpload.mimeType}</div>
                    </div>
                  </div>
                ) : (
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Image to Edit</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileSelect}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={imageSearchGrounding}
                  onChange={(e) => setImageSearchGrounding(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>Enable Web + Image Search Grounding</span>
              </label>

              <button
                type="submit"
                disabled={imageLoading || !imagePrompt.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-md cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                <span>{imageLoading ? 'Rendering Image...' : imageUpload ? 'Edit Image' : 'Generate Image'}</span>
              </button>

              {imageError && (
                <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded">
                  {imageError}
                </div>
              )}
            </form>

            <div className="border border-slate-200 rounded-md bg-slate-50 p-4 flex flex-col justify-between space-y-3 min-h-[280px]">
              {imageResult ? (
                <>
                  <img
                    src={imageResult.dataUrl}
                    alt={imagePrompt}
                    className="w-full max-h-[380px] object-contain rounded border border-slate-200 bg-white"
                  />
                  {imageResult.text && (
                    <p className="text-xs text-slate-600">{imageResult.text}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                    <span className="font-mono text-[11px] text-slate-500">
                      {imageResult.aspectRatio} · {imageResult.imageSize} · {imageResult.model}
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={imageResult.dataUrl}
                        download="genesis-image.png"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setVideoSeedImage({
                            name: 'studio-generated-frame.png',
                            mimeType: imageResult.mimeType,
                            dataBase64: imageResult.imageBase64,
                            previewUrl: imageResult.dataUrl,
                          });
                          setVideoPrompt(`Animate this scene gently with natural motion: ${imagePrompt}`);
                          setActiveStudio('video');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded cursor-pointer"
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>Animate in Video Studio</span>
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-500 space-y-2 p-6">
                  <ImageIcon className="w-7 h-7 text-slate-300" />
                  <p className="text-xs max-w-xs">
                    Generated or edited images will render here with download and video animation
                    handoff.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 5. VIDEO GENERATION & IMAGE ANIMATION STUDIO */}
      {activeStudio === 'video' && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Video Generation &amp; Image Animation Studio (gemini-omni-1.2-flash)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Generate video from text prompts or animate a starting photo via Gemini
                Interactions API. Requires a billing-enabled GEMINI_API_KEY in Settings &gt; Secrets.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">Model: gemini-omni-1.2-flash</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleGenerateVideo} className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1">
                  Video Aspect Ratio
                </span>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {(
                    [
                      { value: '16:9', label: '16:9 Landscape' },
                      { value: '9:16', label: '9:16 Portrait' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setVideoAspectRatio(opt.value)}
                      className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                        videoAspectRatio === opt.value
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="video-prompt" className="block text-xs font-medium text-slate-700 mb-1">
                  Motion / Scene Prompt
                </label>
                <textarea
                  id="video-prompt"
                  rows={3}
                  value={videoPrompt}
                  onChange={(e) => setVideoPrompt(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-slate-700">
                    Optional Starting Image (Animate Image into Video)
                  </span>
                  {videoSeedImage && (
                    <button
                      type="button"
                      onClick={() => setVideoSeedImage(null)}
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      Remove Frame
                    </button>
                  )}
                </div>
                {videoSeedImage ? (
                  <div className="flex items-center gap-3 p-2 border border-slate-200 rounded-md bg-slate-50">
                    <img
                      src={videoSeedImage.previewUrl}
                      alt={videoSeedImage.name}
                      className="w-16 h-16 object-cover rounded border border-slate-200"
                    />
                    <div className="min-w-0 text-xs">
                      <div className="font-medium text-slate-800 truncate">{videoSeedImage.name}</div>
                      <div className="font-mono text-slate-500">Mode: Image-to-Video</div>
                    </div>
                  </div>
                ) : (
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo to Animate</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleVideoSeedSelect}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={videoLoading || !videoPrompt.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-md cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>
                  {videoLoading
                    ? 'Generating Video (up to 3 min)...'
                    : videoSeedImage
                      ? `Animate Image (${videoAspectRatio})`
                      : `Generate Video (${videoAspectRatio})`}
                </span>
              </button>

              {videoError && (
                <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded">
                  {videoError}
                </div>
              )}
            </form>

            <div className="border border-slate-200 rounded-md bg-slate-50 p-4 flex flex-col justify-between space-y-3 min-h-[280px]">
              {videoResult && (videoResult.dataUrl || videoResult.videoUri) ? (
                <>
                  <video
                    controls
                    src={videoResult.dataUrl || videoResult.videoUri}
                    className="w-full max-h-[380px] rounded border border-slate-200 bg-black"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                    <span className="font-mono text-[11px] text-slate-500">
                      {videoResult.mode} · {videoResult.aspectRatio} · {videoResult.model}
                    </span>
                    {videoResult.dataUrl && (
                      <a
                        href={videoResult.dataUrl}
                        download="genesis-video.mp4"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download MP4</span>
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-500 space-y-2 p-6">
                  <Film className="w-7 h-7 text-slate-300" />
                  <p className="text-xs max-w-xs">
                    Rendered landscape (16:9) or portrait (9:16) videos will appear here for playback
                    and download.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
