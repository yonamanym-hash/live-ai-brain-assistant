import { useState, useEffect, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import { YStack, XStack, Button, Input, Paragraph, SizableText, Spinner, toast } from '@blinkdotnew/mobile-ui';
import { Mic, Brain, Volume2, VolumeX, LogIn, LogOut } from '@blinkdotnew/mobile-ui';
import { blink } from '@/lib/blink';
import Robot3DBrain from '@/components/Robot3DBrain';
import { useVoiceRecognition } from '@/hooks/useVoiceRecognition';
import { useAIChat } from '@/hooks/useAIChat';
import { useTextToSpeech } from '@/hooks/useTextToSpeech';

type Emotion = 'neutral' | 'happy' | 'thinking' | 'excited' | 'calm';

export default function BrainScreen() {
  // Auth state
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [showAuth, setShowAuth] = useState(false);

  // Brain state
  const [emotion, setEmotion] = useState<Emotion>('neutral');
  const [callActive, setCallActive] = useState(false);
  const [muted, setMuted] = useState(false);

  // Conversation
  const [transcriptPreview, setTranscriptPreview] = useState('');

  // Hooks
  const { isListening, transcript, startListening, stopListening, isSupported: voiceSupported, error: voiceError } = useVoiceRecognition();
  const { isThinking, streamingText, sendMessage, cancelResponse } = useAIChat();
  const { isSpeaking, unlockAudio, speak, stopSpeaking, isSupported: ttsSupported } = useTextToSpeech();
  const processingRef = useRef(false);
  const unlockedAudioRef = useRef<HTMLAudioElement | null>(null);

  // Auth listener
  useEffect(() => {
    const unsub = blink.auth.onAuthStateChanged((state) => {
      setUser(state.user);
      if (!state.isLoading) setAuthLoading(false);
    });
    return unsub;
  }, []);

  // Update transcript preview
  useEffect(() => {
    if (isListening && transcript) {
      setTranscriptPreview(transcript);
    }
  }, [transcript, isListening]);

  // Update emotion based on state
  useEffect(() => {
    if (isSpeaking) setEmotion('excited');
    else if (isThinking) setEmotion('thinking');
    else if (isListening) setEmotion('calm');
    else setEmotion('neutral');
  }, [isListening, isThinking, isSpeaking]);

  // Sign in
  const handleSignIn = useCallback(async () => {
    if (!authEmail || !authPassword) {
      setAuthError('Enter email and password');
      return;
    }
    setAuthError('');
    try {
      await blink.auth.signInWithEmail(authEmail, authPassword);
      setShowAuth(false);
      toast('Welcome back, Yonas!', { variant: 'success' });
    } catch (e: any) {
      setAuthError(e.message || 'Sign in failed');
    }
  }, [authEmail, authPassword]);

  // Sign up
  const handleSignUp = useCallback(async () => {
    if (!authEmail || !authPassword) {
      setAuthError('Enter email and password');
      return;
    }
    setAuthError('');
    try {
      await blink.auth.signUp({ email: authEmail, password: authPassword, displayName: 'Yonas' });
      setShowAuth(false);
      toast('Account created! Welcome.', { variant: 'success' });
    } catch (e: any) {
      setAuthError(e.message || 'Sign up failed');
    }
  }, [authEmail, authPassword]);

  // Sign out
  const handleSignOut = useCallback(async () => {
    await blink.auth.signOut();
    setCallActive(false);
  }, []);

  // Start call / push-to-talk
  const handleMicPress = useCallback(async () => {
    if (!user) {
      setShowAuth(true);
      return;
    }
    if (processingRef.current) return;
    if (isListening) return;

    processingRef.current = true;

    // Unlock audio during this user gesture so TTS playback works later
    if (Platform.OS === 'web') {
      unlockedAudioRef.current = unlockAudio();
    }

    setCallActive(true);
    startListening();
  }, [user, isListening, startListening, unlockAudio]);

  // Stop listening and process
  const handleMicRelease = useCallback(async () => {
    if (!isListening) {
      processingRef.current = false;
      return;
    }

    try {
      const finalText = await stopListening();
      setTranscriptPreview('');

      if (finalText.trim()) {
        const response = await sendMessage(finalText);
        if (response && !muted) {
          await speak(response, unlockedAudioRef.current ?? undefined);
        }
      }
    } catch (e) {
      console.error('Processing error:', e);
    } finally {
      processingRef.current = false;
      unlockedAudioRef.current = null;
    }
  }, [isListening, stopListening, sendMessage, speak, muted]);

  // Toggle mute TTS
  const toggleMute = useCallback(() => {
    if (isSpeaking) stopSpeaking();
    setMuted(prev => !prev);
  }, [isSpeaking, stopSpeaking]);

  // Loading state
  if (authLoading) {
    return (
      <YStack flex={1} backgroundColor="#0a0a1a" justifyContent="center" alignItems="center">
        <Spinner size="large" color="$color9" />
        <SizableText color="$color10" marginTop="$3">Initializing BRAIN...</SizableText>
      </YStack>
    );
  }

  return (
    <YStack flex={1} backgroundColor="#0a0a1a">
      {/* Header */}
      <XStack
        paddingHorizontal="$4"
        paddingTop={Platform.OS === 'web' ? '$4' : '$10'}
        paddingBottom="$3"
        justifyContent="space-between"
        alignItems="center"
      >
        <XStack alignItems="center" gap="$2">
          <Brain size={24} color="#8b5cf6" />
          <SizableText size="$6" fontWeight="800" color="#e0e0ff">
            BRAIN
          </SizableText>
        </XStack>

        <XStack gap="$3" alignItems="center">
          {user ? (
            <XStack alignItems="center" gap="$2">
              <SizableText size="$3" color="$color10">
                {user.email}
              </SizableText>
              <Button
                size="$2"
                chromeless
                onPress={handleSignOut}
                icon={<LogOut size={16} color="#ef4444" />}
              />
            </XStack>
          ) : (
            <Button
              size="$2"
              chromeless
              onPress={() => setShowAuth(true)}
              icon={<LogIn size={16} color="#8b5cf6" />}
            >
              Sign In
            </Button>
          )}
        </XStack>
      </XStack>

      {/* Auth modal */}
      {showAuth && !user && (
        <YStack
          position="absolute"
          top={0}
          left={0}
          right={0}
          bottom={0}
          zIndex={100}
          backgroundColor="rgba(0,0,0,0.85)"
          justifyContent="center"
          alignItems="center"
          padding="$5"
        >
          <YStack
            backgroundColor="#1a1a3e"
            borderRadius="$4"
            padding="$5"
            width="100%"
            maxWidth={360}
            gap="$4"
          >
            <SizableText size="$6" fontWeight="800" color="#e0e0ff" textAlign="center">
              Sign In to Activate BRAIN
            </SizableText>
            <Paragraph color="$color10" textAlign="center">
              AI voice features require authentication
            </Paragraph>

            <Input
              value={authEmail}
              onChangeText={setAuthEmail}
              placeholder="yonamanym@gmail.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Input
              value={authPassword}
              onChangeText={setAuthPassword}
              placeholder="Enter password"
              secureTextEntry
            />

            {authError ? (
              <SizableText size="$2" color="#ef4444" textAlign="center">
                {authError}
              </SizableText>
            ) : null}

            <Button theme="active" width="100%" onPress={handleSignIn}>
              Sign In
            </Button>

            <Button
              variant="outlined"
              width="100%"
              onPress={handleSignUp}
              borderColor="#8b5cf6"
            >
              Create Account
            </Button>

            <Button chromeless width="100%" onPress={() => setShowAuth(false)}>
              Cancel
            </Button>
          </YStack>
        </YStack>
      )}

      {/* 3D Brain */}
      <YStack flex={1} justifyContent="center" alignItems="center" paddingVertical="$4">
        <Robot3DBrain
          isListening={isListening}
          isThinking={isThinking}
          isSpeaking={isSpeaking}
          emotion={emotion}
        />
      </YStack>

      {/* Status indicator */}
      <YStack alignItems="center" paddingVertical="$2">
        {isListening && (
          <SizableText size="$3" color="#22c55e" fontWeight="600">
            Listening...
          </SizableText>
        )}
        {isThinking && (
          <SizableText size="$3" color="#f97316" fontWeight="600">
            Thinking...
          </SizableText>
        )}
        {isSpeaking && (
          <SizableText size="$3" color="#06b6d4" fontWeight="600">
            Speaking...
          </SizableText>
        )}
        {transcriptPreview && isListening && (
          <SizableText size="$2" color="$color10" textAlign="center" maxWidth="80%" marginTop="$1" numberOfLines={2}>
            "{transcriptPreview}"
          </SizableText>
        )}
        {streamingText && isThinking && (
          <SizableText size="$2" color="$color10" textAlign="center" maxWidth="80%" marginTop="$1" numberOfLines={3}>
            {streamingText}
          </SizableText>
        )}
      </YStack>

      {/* Status bar */}
      {!voiceSupported && (
        <YStack paddingHorizontal="$4" paddingBottom="$2">
          <SizableText size="$2" color="#f97316" textAlign="center">
            Voice recognition is only available on Chrome/Edge browsers
          </SizableText>
        </YStack>
      )}

      {/* Controls */}
      <XStack
        paddingHorizontal="$6"
        paddingBottom={Platform.OS === 'web' ? '$6' : '$10'}
        justifyContent="center"
        alignItems="center"
        gap="$4"
      >
        {/* Mute TTS toggle */}
        <Button
          size="$4"
          borderRadius="$12"
          width={48}
          height={48}
          backgroundColor={muted ? '#ef4444' : '#1a1a3e'}
          borderColor={muted ? '#ef4444' : '#2a2a5e'}
          borderWidth={1}
          onPress={toggleMute}
          icon={muted ? <VolumeX size={20} color="#fff" /> : <Volume2 size={20} color="#06b6d4" />}
        />

        {/* Mic button — push-to-talk */}
        <Button
          size="$6"
          borderRadius="$12"
          width={72}
          height={72}
          backgroundColor={isListening ? '#22c55e' : '#8b5cf6'}
          borderColor={isListening ? '#22c55e' : '#a78bfa'}
          borderWidth={2}
          scale={isListening ? 1.1 : 1}
          onPressIn={handleMicPress}
          onPressOut={handleMicRelease}
          disabled={processingRef.current || isThinking}
          icon={
            isListening
              ? <Mic size={28} color="#fff" />
              : <Mic size={28} color="#fff" />
          }
        />

        {/* Stop button */}
        {(isThinking || isSpeaking) && (
          <Button
            size="$4"
            borderRadius="$12"
            width={48}
            height={48}
            backgroundColor="#ef4444"
            onPress={() => {
              cancelResponse();
              stopSpeaking();
              processingRef.current = false;
            }}
            icon={<VolumeX size={20} color="#fff" />}
          />
        )}
      </XStack>

      {/* Hint text */}
      <YStack paddingBottom="$4" alignItems="center">
        <SizableText size="$1" color="$color11" textAlign="center">
          {user
            ? 'Hold the mic button and speak, release to send'
            : 'Sign in to start talking with BRAIN'}
        </SizableText>
      </YStack>
    </YStack>
  );
}
