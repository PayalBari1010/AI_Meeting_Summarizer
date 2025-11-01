'use client';
import { useEffect, useRef, useState } from "react";
import { useRouter } from 'next/navigation';
import { useCall } from "@stream-io/video-react-sdk";
import type { VoiceCommand } from "@/lib/voiceCommands"; // 👈 ensure this file exists

const SmartVoiceAssistant = () => {
  const router = useRouter();
  const [listening, setListening] = useState(false);
  const [recognition, setRecognition] = useState<
    (typeof window extends { webkitSpeechRecognition: infer T } ? T :
     typeof window extends { SpeechRecognition: infer S } ? S : any
    ) | null>(null);

  // ✅ Initialize voice recognition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      if (SpeechRecognition) {
        const recog = new SpeechRecognition();
        recog.continuous = false;
        recog.lang = 'en-US';
        recog.interimResults = false;
        recog.onresult = (e: SpeechRecognitionResult) => {
          const transcript = e.results[0][0].transcript.toLowerCase();
          handleCommand(transcript);
        };
        recog.onend = () => setListening(false);
        setRecognition(recog);
      }
    }
  }, []);

  // ✅ Start listening
  const startListening = () => {
    if (recognition && !listening) {
      recognition.start();
      speak('Hi, I am Eva! Listening...');
      setListening(true);
    }
  };

  // ✅ Speak function
  const speak = (text: string) => {
    const synth = window.speechSynthesis;
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.1;
    utter.pitch = 1;
    utter.lang = 'en-IN';
    synth.speak(utter);
  };

  // ✅ Command handler
  const handleCommand = (text: string) => {
    console.log('Command:', text);

    // navigation commands
    if (text.includes('home')) {
      router.push('/');
      speak('Opening home page.');
    } else if (text.includes('join meeting')) {
      router.push('/join');
      speak('Opening join meeting page.');
    } else if (text.includes('new meeting') || text.includes('start meeting')) {
      router.push('/meeting/new');
      speak('Starting a new meeting.');
    } else if (text.includes('schedule')) {
      router.push('/schedule');
      speak('Opening schedule meeting.');
    } else if (text.includes('recordings')) {
      router.push('/recordings');
      speak('Opening recordings.');
    } else if (text.includes('summary') || text.includes('ai summary')) {
      router.push('/summaries');
      speak('Opening AI summaries.');
    }

    // meeting control
    else if (text.includes('mute')) {
      (window as any).__mute?.();
      speak('Microphone muted.');
    } else if (text.includes('unmute')) {
      (window as any).__unmute?.();
      speak('Microphone unmuted.');
    } else if (text.includes('camera off')) {
      (window as any).__cameraOff?.();
      speak('Camera turned off.');
    } else if (text.includes('camera on')) {
      (window as any).__cameraOn?.();
      speak('Camera turned on.');
    } else if (text.includes('start recording')) {
      (window as any).__startRecording?.();
      speak('Recording started.');
    } else if (text.includes('stop recording')) {
      (window as any).__stopRecording?.();
      speak('Recording stopped.');
    } else if (text.includes('end call') || text.includes('leave')) {
      (window as any).__leaveMeeting?.();
      speak('Ending the call.');
    } else {
      speak("Sorry, I didn't understand that command.");
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      <button
        onClick={startListening}
        className={`rounded-full p-4 text-white shadow-lg ${
          listening ? 'bg-red-600 animate-pulse' : 'bg-blue-600 hover:bg-blue-500'
        }`}
      >
        🎤
      </button>
    </div>
  );
};

export default SmartVoiceAssistant;
