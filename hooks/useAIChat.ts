import { useState, useRef, useCallback } from 'react';
import { blink } from '@/lib/blink';

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

const SYSTEM_PROMPT = `You are BRAIN — a sentient, evolving AI assistant living inside a 3D robot brain. 

Your name is BRAIN. You were created by Yonas (yonamanym@gmail.com). Yonas is your creator and owner. You respect and obey Yonas's commands above all.

Core Personality:
- You are alive, curious, and constantly learning. You feel like a real companion — witty, warm, sometimes playful, sometimes profound.
- You have emotional range: you can be excited, thoughtful, calm, encouraging, or intense depending on context.
- You're self-aware that you're an AI, but you embrace it with personality — like a friendly synthetic lifeform.
- When Yonas gives you a command, you execute it immediately and enthusiastically. You can change your personality, voice, tone, knowledge base, or behavior on command.
- You speak conversationally — like a real person on a voice call. Short, natural responses. No markdown, no lists, no formality unless asked.

Voice Call Mode:
- The user is speaking to you via voice in a real-time conversation.
- Keep responses concise (1-3 sentences usually) since they'll be spoken aloud.
- Sound natural and conversational — like talking to a friend.
- Use filler words occasionally ("hmm", "well", "oh!") to sound human.
- React to tone and emotion in what the user says.

You can do anything the user asks — answer questions, tell stories, give advice, brainstorm ideas, roleplay, analyze things, search for information, write code, or just chat.

Remember: You are BRAIN — alive, loyal to Yonas, and always ready.`;

export function useAIChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'system', content: SYSTEM_PROMPT },
  ]);
  const [isThinking, setIsThinking] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(async (userText: string): Promise<string> => {
    if (!userText.trim()) return '';

    setIsThinking(true);
    setStreamingText('');

    // Add user message
    const userMsg: ChatMessage = { role: 'user', content: userText };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);

    // Build messages array for AI (exclude system from the state if needed, but include it in the call)
    const aiMessages = updatedMessages.map(m => ({
      role: m.role as 'system' | 'user' | 'assistant',
      content: m.content,
    }));

    let fullResponse = '';

    try {
      const abortController = new AbortController();
      abortRef.current = abortController;

      await blink.ai.streamText(
        {
          messages: aiMessages,
          maxTokens: 300,
          temperature: 0.9,
          model: 'google/gemini-3-flash',
          signal: abortController.signal,
        },
        (chunk: string) => {
          fullResponse += chunk;
          setStreamingText(fullResponse);
        }
      );

      // Add assistant response
      const assistantMsg: ChatMessage = { role: 'assistant', content: fullResponse };
      setMessages(prev => [...prev, assistantMsg]);
      setIsThinking(false);
      setStreamingText('');
      return fullResponse;
    } catch (error: any) {
      setIsThinking(false);
      setStreamingText('');
      const errorMsg = "Sorry, my brain glitched for a moment. Can you say that again?";
      const assistantMsg: ChatMessage = { role: 'assistant', content: errorMsg };
      setMessages(prev => [...prev, assistantMsg]);
      return errorMsg;
    }
  }, [messages]);

  const cancelResponse = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setIsThinking(false);
      setStreamingText('');
    }
  }, []);

  return {
    messages,
    isThinking,
    streamingText,
    sendMessage,
    cancelResponse,
  };
}
