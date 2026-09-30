import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  User,
  Bot,
  RotateCcw,
  HelpCircle,
  ArrowRight
} from 'lucide-react';
import { ChatMessage } from '../types';
import { generateAssistantResponse } from '../services/aiAssistantService';

const SUGGESTED_QUESTIONS = [
  'Which product is selling the most?',
  'Which marketplace has the highest sales?',
  'Which products are low in stock?',
  'How can I reduce my shipping cost?',
  'What is my estimated profit?',
  'Why did my sales decrease?',
];

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-welcome',
    sender: 'assistant',
    text: 'Hello! I am your FlowSeller AI business assistant. I can analyze your sales, inventory levels, marketplace performance, and profit margins across Amazon, Flipkart, Meesho, and Shopify.\n\nHow can I help you today?',
    timestamp: 'Just now',
  },
];

export const AiAssistantView: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputValue, setInputValue] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom when messages update
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isTyping) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) {
      setInputValue('');
    }
    setIsTyping(true);

    try {
      const result = await generateAssistantResponse(text);
      const aiMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        text: result.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMessage]);
    } catch {
      const errorMessage: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'assistant',
        text: 'Sorry, I encountered an issue analyzing your store data. Please try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearChat = () => {
    setMessages(INITIAL_MESSAGES);
    setInputValue('');
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto flex flex-col h-[calc(100vh-8.5rem)] min-h-[550px]">
      {/* 1. Header */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-xs flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-xs">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-gray-900">
                FlowSeller AI
              </h1>
              <span className="text-[10px] bg-purple-50 text-purple-700 border border-purple-200 font-semibold px-2 py-0.5 rounded-full">
                Assistant Preview
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Your e-commerce business assistant
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClearChat}
          className="text-xs text-gray-500 hover:text-gray-800 bg-gray-50 hover:bg-gray-100 border border-gray-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Reset conversation"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Clear Chat</span>
        </button>
      </div>

      {/* 2. Suggested Questions Bar */}
      <div className="bg-white border border-gray-200 rounded-xl p-3 shadow-xs shrink-0">
        <div className="flex items-center gap-1.5 text-xs text-gray-500 font-medium mb-2">
          <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
          <span>Suggested questions:</span>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
          {SUGGESTED_QUESTIONS.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => handleSendMessage(question)}
              disabled={isTyping}
              className="whitespace-nowrap px-3 py-1.5 rounded-lg bg-gray-50 hover:bg-indigo-50 hover:text-indigo-700 text-gray-700 border border-gray-200 hover:border-indigo-200 transition-colors cursor-pointer disabled:opacity-50 shrink-0 font-medium"
            >
              {question}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Chat Messages Area */}
      <div className="flex-1 bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-xs overflow-y-auto space-y-4">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';

          return (
            <div
              key={msg.id}
              className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {/* Assistant avatar on the left */}
              {!isUser && (
                <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              {/* Message Bubble */}
              <div
                className={`max-w-[85%] sm:max-w-xl rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                  isUser
                    ? 'bg-indigo-600 text-white rounded-br-xs shadow-xs'
                    : 'bg-gray-50 text-gray-900 border border-gray-200/80 rounded-bl-xs'
                }`}
              >
                <div className="whitespace-pre-line font-normal">{msg.text}</div>
                <div
                  className={`text-[10px] mt-1.5 flex items-center gap-1 ${
                    isUser ? 'text-indigo-200 justify-end' : 'text-gray-400'
                  }`}
                >
                  <span>{msg.timestamp}</span>
                </div>
              </div>

              {/* User avatar on the right */}
              {isUser && (
                <div className="w-7 h-7 rounded-lg bg-gray-900 flex items-center justify-center text-white shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}

        {/* Typing Indicator */}
        {isTyping && (
          <div className="flex gap-3 justify-start items-center">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-2xl px-4 py-2.5 text-xs text-gray-500 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-pulse"></span>
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-pulse delay-100"></span>
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-pulse delay-200"></span>
              <span className="ml-1 text-[11px]">Analyzing multi-channel data...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 4. Chat Input Area */}
      <div className="bg-white border border-gray-200 rounded-xl p-3 shadow-xs shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isTyping}
            placeholder="Ask FlowSeller AI about products, stockouts, shipping, or profits..."
            className="flex-1 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs sm:text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
          />

          <button
            type="submit"
            disabled={!inputValue.trim() || isTyping}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 rounded-lg transition-colors cursor-pointer shadow-xs shrink-0"
          >
            <span>Send</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="flex items-center justify-between text-[11px] text-gray-400 mt-2 px-1">
          <span>FlowSeller AI Assistant • Local Heuristics Engine</span>
          <span>Press Enter to send</span>
        </div>
      </div>
    </div>
  );
};
