import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  User,
  Bot,
  RotateCcw,
  HelpCircle,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  ChevronDown,
  Loader2,
  Zap,
  Boxes,
  Truck,
  Cpu,
  ArrowRight
} from 'lucide-react';
import { ChatMessage, ChatActionExecution } from '../types';
import { generateAssistantResponse, runAiDiagnostics, executeAiAction } from '../services/aiAssistantService';

const SUGGESTED_QUESTIONS = [
  'Which products are selling the most?',
  'What is my estimated profit?',
  'Which products have low stock?',
  'Which marketplace has the highest revenue?',
  'Which products have high return rates?',
  'What business costs should I investigate?',
  'How can I improve my inventory planning?',
];

const QUICK_AUTOMATION_ACTIONS = [
  {
    id: 'automate-all',
    label: 'Automate All Store Tasks',
    icon: Zap,
    prompt: 'Automate all store tasks now: sync Amazon SP-API, replenish low inventory, and batch pack pending orders.',
    color: 'bg-amber-500/10 text-amber-700 border-amber-200 hover:bg-amber-500/20',
  },
  {
    id: 'sync-amazon',
    label: 'Sync Amazon SP-API',
    icon: RefreshCw,
    prompt: 'Sync Amazon SP-API marketplace data, verify orders, and reconcile fulfillable inventory.',
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100',
  },
  {
    id: 'restock-inventory',
    label: 'Auto-Restock Low SKUs',
    icon: Boxes,
    prompt: 'Restock low inventory: add a 50-unit safety buffer to Fast Charging Cables and low-stock products.',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
  },
  {
    id: 'batch-pack',
    label: 'Batch Pack 18 Orders',
    icon: Truck,
    prompt: 'Batch pack all pending orders and generate courier dispatch manifests.',
    color: 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100',
  },
];

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-welcome',
    sender: 'assistant',
    text: `Hello! I am your Utraj Seller Desk Autonomous Copilot powered by NVIDIA & OpenRouter models.

I can both analyze your store and execute real operational work:
• 🔄 **Amazon SP-API Synchronization:** Pull real-time orders, reconcile catalog items, and verify inventory buffers.
• 📦 **Automated Inventory Replenishment:** Auto-detect low-stock SKUs and restock safety buffers across channels.
• 🚚 **Order Processing & Packaging:** Batch pack pending orders and allocate courier manifests for Delhivery & Blue Dart.
• 📊 **Profit & COGS Accounting:** Calculate verified net margins and recommend packaging optimizations.

Click any automation chip above or ask me to perform tasks across your store.`,
    timestamp: 'Just now',
    source: 'openrouter_nvidia',
    model: 'openai/gpt-4o • NVIDIA Nemotron Ready',
  },
];

export const AiAssistantView: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputValue, setInputValue] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [conversationId, setConversationId] = useState<string>(() => `conv_${Date.now()}`);
  const [diagModalOpen, setDiagModalOpen] = useState<boolean>(false);
  const [diagLoading, setDiagLoading] = useState<boolean>(false);
  const [diagReport, setDiagReport] = useState<any>(null);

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

    // Format recent history for multi-turn conversational context
    const historyPayload = messages
      .slice(-6)
      .map((m) => ({ sender: m.sender, text: m.text }));

    try {
      const result = await generateAssistantResponse(text, conversationId, historyPayload);
      const aiMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        text: result.text,
        suggestedFollowUps: result.suggestedFollowUps,
        actionExecution: result.actionExecution,
        source: result.source,
        model: result.model,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMessage]);
    } catch (err: any) {
      const errorMessage: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'assistant',
        text: `Error analyzing store data: ${err.message || 'Unable to connect to AI service'}. Please check your connection or retry.`,
        isError: true,
        retryText: text,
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
    setConversationId(`conv_${Date.now()}`);
  };

  const handleRunDiagnostics = async () => {
    setDiagModalOpen(true);
    setDiagLoading(true);
    try {
      const report = await runAiDiagnostics();
      setDiagReport(report);
    } catch (e: any) {
      setDiagReport({
        timestamp: new Date().toISOString(),
        totalTests: 0,
        passedTests: 0,
        failedTests: 1,
        tests: [{ id: 'err', name: 'Diagnostics Execution', passed: false, durationMs: 0, details: e.message }],
      });
    } finally {
      setDiagLoading(false);
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4 max-w-4xl mx-auto flex flex-col h-[calc(100vh-13rem)] sm:h-[calc(100vh-10rem)] lg:h-[calc(100vh-8.5rem)] min-h-[460px]">
      {/* 1. Header with Model & Autonomous Mode Badge */}
      <div className="bg-white border border-gray-200 rounded-xl p-3.5 sm:p-5 shadow-xs flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white shadow-xs shrink-0">
            <Cpu className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <h1 className="text-sm sm:text-lg font-bold tracking-tight text-gray-900 truncate">
                Utraj Seller Desk Copilot
              </h1>
              <span className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                NVIDIA / OpenRouter Active
              </span>
              <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium px-2 py-0.5 rounded-full hidden sm:inline-flex items-center gap-1">
                <Zap className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
                Autonomous Agent Enabled
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-gray-500 truncate hidden xs:block">
              Multi-marketplace business intelligence & operational automation for Amazon, Flipkart & Meesho
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRunDiagnostics}
            className="text-xs text-indigo-700 hover:text-indigo-800 bg-indigo-50/80 hover:bg-indigo-100/80 border border-indigo-200 p-2 sm:px-3 sm:py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer font-medium min-h-[38px]"
            title="Verify model connectivity & security tests"
          >
            <ShieldCheck className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Verify Model & Math</span>
          </button>

          <button
            type="button"
            onClick={handleClearChat}
            className="text-xs text-gray-500 hover:text-gray-800 bg-gray-50 hover:bg-gray-100 border border-gray-200 p-2 sm:px-3 sm:py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer min-h-[38px]"
            title="Reset conversation"
          >
            <RotateCcw className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Clear Chat</span>
          </button>
        </div>
      </div>

      {/* 2. Autonomous Action Hub (1-Click Store Automation) */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 border border-indigo-950 rounded-xl p-3 shadow-xs shrink-0 text-white">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-200">
            <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>Autonomous Store Operations (1-Click Execution)</span>
          </div>
          <span className="text-[10px] text-indigo-300 font-mono hidden sm:inline">
            Automates SP-API, Stock & Logistics
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {QUICK_AUTOMATION_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => handleSendMessage(action.prompt)}
                disabled={isTyping}
                className="flex items-center gap-2 p-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-white font-medium transition-all cursor-pointer text-left disabled:opacity-50"
              >
                <div className="w-6 h-6 rounded-md bg-white/20 flex items-center justify-center shrink-0">
                  <Icon className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <span className="truncate text-[11px] sm:text-xs">{action.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Suggested Business Questions */}
      <div className="bg-white border border-gray-200 rounded-xl p-2.5 shadow-xs shrink-0">
        <div className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium mb-1.5">
          <HelpCircle className="w-3 h-3 text-indigo-600" />
          <span>Quick analytics questions:</span>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
          {SUGGESTED_QUESTIONS.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => handleSendMessage(question)}
              disabled={isTyping}
              className="whitespace-nowrap px-2.5 py-1 rounded-lg bg-gray-50 hover:bg-indigo-50 hover:text-indigo-700 text-gray-700 border border-gray-200 hover:border-indigo-200 transition-colors cursor-pointer disabled:opacity-50 shrink-0 text-[11px] font-medium"
            >
              {question}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Chat Messages Area */}
      <div className="flex-1 bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-xs overflow-y-auto space-y-4">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          const isError = Boolean(msg.isError);

          return (
            <div
              key={msg.id}
              className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {/* Assistant avatar on the left */}
              {!isUser && (
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    isError
                      ? 'bg-rose-50 border border-rose-200 text-rose-600'
                      : 'bg-indigo-50 border border-indigo-100 text-indigo-600'
                  }`}
                >
                  {isError ? <AlertCircle className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>
              )}

              {/* Message Bubble */}
              <div
                className={`max-w-[85%] sm:max-w-xl rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                  isUser
                    ? 'bg-indigo-600 text-white rounded-br-xs shadow-xs'
                    : isError
                    ? 'bg-rose-50/80 text-rose-900 border border-rose-200 rounded-bl-xs'
                    : 'bg-gray-50 text-gray-900 border border-gray-200/80 rounded-bl-xs'
                }`}
              >
                {/* Automated Action Card if action was executed */}
                {!isUser && !isError && msg.actionExecution && (
                  <div className="mb-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl animate-in fade-in">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5 text-emerald-900 font-semibold text-xs">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>{msg.actionExecution.label}</span>
                      </div>
                      <span className="text-[10px] bg-emerald-200/80 text-emerald-900 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                        Executed
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-800 leading-snug">
                      {msg.actionExecution.details}
                    </p>
                  </div>
                )}

                {/* Content */}
                <div className="whitespace-pre-line font-normal space-y-1">
                  {msg.text}
                </div>

                {/* Error retry button */}
                {isError && msg.retryText && (
                  <div className="mt-3 pt-2 border-t border-rose-200 flex items-center justify-between">
                    <span className="text-[11px] text-rose-700 font-medium">Failed to complete request</span>
                    <button
                      type="button"
                      onClick={() => handleSendMessage(msg.retryText)}
                      disabled={isTyping}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-md transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Retry Question</span>
                    </button>
                  </div>
                )}

                {/* Follow-up question chips */}
                {!isUser && !isError && msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-gray-200/60">
                    <p className="text-[11px] text-gray-500 font-medium mb-1.5 flex items-center gap-1">
                      <span>Related actions & questions:</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.suggestedFollowUps.map((followUp, idx) => (
                        <button
                          key={`${msg.id}-fu-${idx}`}
                          type="button"
                          onClick={() => handleSendMessage(followUp)}
                          disabled={isTyping}
                          className="text-[11px] bg-white hover:bg-indigo-50 hover:text-indigo-700 text-gray-700 border border-gray-200 hover:border-indigo-200 px-2.5 py-1 rounded-md transition-colors cursor-pointer text-left disabled:opacity-50 inline-flex items-center gap-1"
                        >
                          <span>{followUp}</span>
                          <ArrowRight className="w-3 h-3 text-indigo-500" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Footer metadata */}
                <div
                  className={`text-[10px] mt-2 flex items-center justify-between gap-2 ${
                    isUser ? 'text-indigo-200 justify-end' : 'text-gray-400'
                  }`}
                >
                  {!isUser && !isError && (
                    <span className="inline-flex items-center gap-1 font-mono text-[9px] text-gray-500 bg-gray-200/60 px-1.5 py-0.5 rounded">
                      <Cpu className="w-2.5 h-2.5 text-indigo-600" />
                      {msg.model || (msg.source === 'openrouter_nvidia' ? 'OpenRouter • GPT-4o / NVIDIA' : 'Flow Analytics Engine')}
                    </span>
                  )}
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

        {/* Typing / Loading Indicator */}
        {isTyping && (
          <div className="flex gap-3 justify-start items-center">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-2xl px-4 py-2.5 text-xs text-gray-600 flex items-center gap-2 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse"></span>
              <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse delay-100"></span>
              <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse delay-200"></span>
              <span className="ml-1 text-[11px] font-medium text-gray-700">
                Processing with NVIDIA & OpenRouter AI model...
              </span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 5. Chat Input Area */}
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
            placeholder="Ask AI or give command (e.g. 'Automate all store tasks', 'Sync Amazon', 'Restock low inventory')..."
            className="flex-1 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs sm:text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
          />

          <button
            type="submit"
            disabled={!inputValue.trim() || isTyping}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 rounded-lg transition-colors cursor-pointer shadow-xs shrink-0"
          >
            {isTyping ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Working...</span>
              </>
            ) : (
              <>
                <span>Execute</span>
                <Send className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </form>

        <div className="flex items-center justify-between text-[11px] text-gray-400 mt-2 px-1">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            NVIDIA & OpenRouter Secured • Full Store Automation Engine Active
          </span>
          <span>Press Enter to send</span>
        </div>
      </div>

      {/* 6. Diagnostics Verification Modal */}
      {diagModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                <h3 className="font-semibold text-gray-900 text-sm sm:text-base">
                  AI Model & Automation Diagnostics
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDiagModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-xs px-2 py-1 rounded"
              >
                ✕ Close
              </button>
            </div>

            {diagLoading ? (
              <div className="py-8 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto" />
                <p className="text-xs text-gray-600">Verifying OpenRouter, NVIDIA models and store automation...</p>
              </div>
            ) : diagReport ? (
              <div className="space-y-3 max-h-[60vh] overflow-y-auto">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs">
                  <div>
                    <span className="font-semibold text-gray-900">Test Execution Summary</span>
                    <p className="text-gray-500 text-[11px]">{new Date(diagReport.timestamp).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold text-[11px]">
                      {diagReport.passedTests} Passed
                    </span>
                    {diagReport.failedTests > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-semibold text-[11px]">
                        {diagReport.failedTests} Failed
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  {diagReport.tests?.map((t: any) => (
                    <div
                      key={t.id}
                      className="p-3 rounded-lg border border-gray-100 bg-white shadow-2xs space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-gray-900">{t.name}</span>
                        {t.passed ? (
                          <span className="flex items-center gap-1 text-emerald-600 font-medium text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Passed ({t.durationMs}ms)
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-rose-600 font-medium text-[11px]">
                            <AlertCircle className="w-3.5 h-3.5" /> Failed
                          </span>
                        )}
                      </div>
                      <p className="text-gray-500 text-[11px]">{t.details}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setDiagModalOpen(false)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
