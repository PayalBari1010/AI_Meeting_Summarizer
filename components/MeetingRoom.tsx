'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CallControls,
  CallParticipantsList,
  CallStatsButton,
  CallingState,
  PaginatedGridLayout,
  SpeakerLayout,
  useCallStateHooks,
  useCall,
} from '@stream-io/video-react-sdk';
import { useRouter, useSearchParams } from 'next/navigation';
import { Users, LayoutList } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import Loader from './Loader';
import { cn } from '@/lib/utils';
import PostMeetingModal from './PostMeetingModal';
import type { VoiceCommand } from '@/lib/voiceCommands';

type CallLayoutType = 'grid' | 'speaker-left' | 'speaker-right';

const MeetingRoom = () => {
  const searchParams = useSearchParams();
  const isPersonalRoom = !!searchParams.get('personal');
  const router = useRouter();

  const [layout, setLayout] = useState<CallLayoutType>('speaker-left');
  const [showParticipants, setShowParticipants] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [language, setLanguage] = useState<string>('en');

  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();
  const call = useCall();

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [postData, setPostData] = useState<{
    transcription: string;
    summary: {
      'Key Points': string;
      'Key Decisions': string;
      'Task Assignments': string;
    };
    pdf_url: string;
  } | null>(null);

  const backendUrl =
    process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';

  // ✅ Define helper functions BEFORE hooks that use them
  const stopRecording = () => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      mr.stop();
      mr.stream.getTracks().forEach((t) => t.stop());
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setPostData(null);
    setPostModalOpen(true);
  };

  const startRecording = async () => {
    if (isRecording || mediaRecorderRef.current) return;
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      let micStream: MediaStream | null = null;
      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        micStream = null;
      }

      const composedStream = new MediaStream([
        ...displayStream.getVideoTracks(),
        ...(micStream
          ? micStream.getAudioTracks()
          : displayStream.getAudioTracks()),
      ]);

      const mr = new MediaRecorder(composedStream, {
        mimeType: 'video/webm;codecs=vp8,opus',
      });

      recordedChunksRef.current = [];

      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
      };

      mr.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: 'video/webm',
        });
        if (blob.size === 0) {
          setIsUploading(false);
          return;
        }

        try {
          const form = new FormData();
          const filename = `meeting-${Date.now()}.webm`;
          form.append('file', new File([blob], filename, { type: 'video/webm' }));
          form.append('lang', language);

          setIsUploading(true);

          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 5 * 60 * 1000);

          const res = await fetch(`${backendUrl}/upload`, {
            method: 'POST',
            body: form,
            signal: controller.signal,
          });

          const json = await res.json();
          clearTimeout(timeout);

          if (!res.ok) throw new Error(json?.error || 'Upload failed');

          // Auto-save to dashboard
          try {
            await fetch(`${backendUrl}/save-summary`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title: 'Meeting summary',
                transcription: json.transcription,
                summary: json.summary,
                pdf_url: json.pdf_url,
              }),
            });
          } catch (_) {}

          setPostData({
            transcription: json.transcription,
            summary: json.summary,
            pdf_url: json.pdf_url,
          });
          setPostModalOpen(true);
          setIsUploading(false);
        } catch (e) {
          console.error(e);
          setIsUploading(false);
        }
      };

      mr.start(500);
      mediaRecorderRef.current = mr;
      setIsRecording(true);
    } catch (e) {
      console.error('Recording start failed', e);
      alert(
        'Failed to start recording. Please check your browser permissions for screen sharing.'
      );
    }
  };

  const handleLeave = () => {
    stopRecording();
    setTimeout(() => {
      router.push('/');
    }, 2000);
  };

  // ✅ Register global voice-assistant actions BEFORE conditional returns
  useEffect(() => {
    (window as any).__startRecording = startRecording;
    (window as any).__stopRecording = stopRecording;
    (window as any).__handleLeave = handleLeave;
    return () => {
      delete (window as any).__startRecording;
      delete (window as any).__stopRecording;
      delete (window as any).__handleLeave;
    };
  }, [startRecording, stopRecording, handleLeave]);

  // ✅ Clean up recording when leaving
  useEffect(() => {
    if (callingState !== CallingState.JOINED) return;
    return () => {
      try {
        if (isRecording) stopRecording();
      } catch {}
    };
  }, [callingState, isRecording]);

  if (callingState !== CallingState.JOINED) return <Loader />;

  const CallLayout = () => {
    switch (layout) {
      case 'grid':
        return <PaginatedGridLayout />;
      case 'speaker-right':
        return <SpeakerLayout participantsBarPosition="left" />;
      default:
        return <SpeakerLayout participantsBarPosition="right" />;
    }
  };

  return (
    <section className="relative h-screen w-full overflow-hidden pt-4 text-white">
      <div className="relative flex size-full items-center justify-center">
        <div className="flex size-full max-w-[1000px] items-center">
          <CallLayout />
        </div>

        <div
          className={cn('h-[calc(100vh-86px)] hidden ml-2', {
            'show-block': showParticipants,
          })}
        >
          <CallParticipantsList onClose={() => setShowParticipants(false)} />
        </div>
      </div>

      <div className="fixed bottom-0 flex w-full items-center justify-center gap-5">
        <CallControls onLeave={handleLeave} />
        <DropdownMenu>
          <div className="flex items-center">
            <DropdownMenuTrigger className="cursor-pointer rounded-2xl bg-[#19232d] px-4 py-2 hover:bg-[#4c535b]">
              <LayoutList size={20} className="text-white" />
            </DropdownMenuTrigger>
          </div>
          <DropdownMenuContent className="border-dark-1 bg-dark-1 text-white">
            {['Grid', 'Speaker-Left', 'Speaker-Right'].map((item, index) => (
              <div key={index}>
                <DropdownMenuItem
                  onClick={() =>
                    setLayout(item.toLowerCase() as CallLayoutType)
                  }
                >
                  {item}
                </DropdownMenuItem>
                <DropdownMenuSeparator className="border-dark-1" />
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <CallStatsButton />
        <button onClick={() => setShowParticipants((prev) => !prev)}>
          <div className="cursor-pointer rounded-2xl bg-[#19232d] px-4 py-2 hover:bg-[#4c535b]">
            <Users size={20} className="text-white" />
          </div>
        </button>

        {!isPersonalRoom && (
          <button
            onClick={isRecording ? stopRecording : startRecording}
            className="cursor-pointer rounded-2xl bg-[#19232d] px-4 py-2 hover:bg-[#4c535b]"
          >
            {isRecording ? 'Stop Recording' : 'Start Recording'}
          </button>
        )}

        <div className="flex items-center gap-2 rounded-2xl bg-[#19232d] px-3 py-2 text-sm">
          <span className="text-gray-300">Language:</span>
          <select
            className="bg-transparent outline-none"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {[
              ['en', 'English'],
              ['hi', 'Hindi'],
              ['mr', 'Marathi'],
              ['fr', 'French'],
              ['ru', 'Russian'],
              ['es', 'Spanish'],
            ].map(([code, label]) => (
              <option key={code} value={code} className="text-black">
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <PostMeetingModal
        open={postModalOpen}
        onOpenChange={(v) => {
          setPostModalOpen(v);
          if (!v) router.push('/');
        }}
        data={postData}
        processing={isUploading}
        errorMessage={
          !isUploading && !postData
            ? 'Processing failed or server unavailable. Please try again.'
            : null
        }
        onRetry={() => {
          const chunks = recordedChunksRef.current;
          if (!chunks || chunks.length === 0) return;
          (async () => {
            const blob = new Blob(chunks, { type: 'video/webm' });
            const form = new FormData();
            const filename = `meeting-retry-${Date.now()}.webm`;
            form.append('file', new File([blob], filename, { type: 'video/webm' }));
            form.append('lang', language);
            try {
              setIsUploading(true);
              const res = await fetch(`${backendUrl}/upload`, {
                method: 'POST',
                body: form,
              });
              const json = await res.json();
              if (!res.ok)
                throw new Error(json?.error || 'Upload failed');
              setPostData({
                transcription: json.transcription,
                summary: json.summary,
                pdf_url: json.pdf_url,
              });
            } catch (e) {
              console.error(e);
            } finally {
              setIsUploading(false);
            }
          })();
        }}
      />
    </section>
  );
};

export default MeetingRoom;
