"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { MessageCircle, ImageIcon, Send, Loader2, X, RotateCcw, Volume2, VolumeX, Mic, MicOff } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  image?: string;
  timestamp: Date;
}

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([{
        id: Date.now().toString(),
        role: "assistant",
        content: "Hey, I'm Curevo, your medical assistant for water-borne diseases. I can help you figure out what might be going on if you're feeling sick. Just tell me your symptoms or you can even upload a photo. What brings you here today?",
        timestamp: new Date()
      }]);
    }
  }, [messages.length]);

  // Initialize speech recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.language = 'en-US';

      recognitionRef.current.onstart = () => {
        setIsListening(true);
      };

      recognitionRef.current.onresult = (event: any) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            setInput(prev => prev + transcript + ' ');
          } else {
            interimTranscript += transcript;
          }
        }
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current.onerror = () => {
        setIsListening(false);
      };
    }
  }, []);

  const startListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.start();
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  };

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) {
      alert("Your browser doesn't support text-to-speech");
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();
    setIsSpeaking(false);

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1.2;
    utterance.volume = 1;
    
    // Try to use a good voice
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const englishVoices = voices.filter(v => v.lang.includes('en'));
      if (englishVoices.length > 0) {
        utterance.voice = englishVoices[0];
      } else {
        utterance.voice = voices[0];
      }
    }
    
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const processImageFile = (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      alert("Image size should be less than 10MB");
      return;
    }

    if (!file.type.startsWith('image/')) {
      alert("Please select a valid image file");
      return;
    }

    setSelectedImage(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setImagePreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    const imageFile = files.find(file => file.type.startsWith('image/'));
    
    if (imageFile) {
      processImageFile(imageFile);
    } else {
      alert("Please drop a valid image file");
    }
  };

  const clearImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const startNewChat = () => {
    setMessages([]);
    setInput("");
    clearImage();
  };

  const handleSend = async () => {
    if (!input.trim() && !selectedImage) return;

    setIsLoading(true);
    
    let messageContent = input || "";
    if (selectedImage && !input.trim()) {
      messageContent = "📷 Please analyze this image for symptoms";
    } else if (selectedImage && input.trim()) {
      messageContent = input + "\n\n📷 Image attached";
    }
    
    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: messageContent,
      image: imagePreview || undefined,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    
    const assistantMessageId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      timestamp: new Date()
    }]);

    const messageText = input;
    setInput("");
    const imageFile = selectedImage;
    clearImage();

    try {
      const formData = new FormData();
      formData.append("message", messageText);
      if (imageFile) {
        formData.append("image", imageFile);
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("HTTP error! status: " + response.status);
      }

      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        const data = await response.json();
        setMessages(prev => 
          prev.map(msg => 
            msg.id === assistantMessageId 
              ? { ...msg, content: data.response }
              : msg
          )
        );
        return;
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response stream available");

      let assistantContent = "";
      let hasSpoken = false;
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = new TextDecoder().decode(value);
        const lines = chunk.split('\n');
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.text) {
                assistantContent += data.text;
                setMessages(prev => 
                  prev.map(msg => 
                    msg.id === assistantMessageId 
                      ? { ...msg, content: assistantContent }
                      : msg
                  )
                );
              }
              if (data.done) {
                // Auto-speak the complete message
                if (assistantContent.trim() && !hasSpoken) {
                  hasSpoken = true;
                  setTimeout(() => speakText(assistantContent), 500);
                }
                break;
              }
              if (data.error) {
                throw new Error(data.error);
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }

      if (!assistantContent.trim()) {
        setMessages(prev => 
          prev.map(msg => 
            msg.id === assistantMessageId 
              ? { ...msg, content: "I couldn't process your request. Please try again with different symptoms or image." }
              : msg
          )
        );
      }

    } catch (error) {
      console.error("Chat error:", error);
      let errorMessage = "I'm having some technical trouble right now. Can you try again in a moment?";
      
      if (error instanceof Error) {
        if (error.message.includes('503') || error.message.includes('Service Unavailable')) {
          errorMessage = "The AI service is down at the moment. It might be getting maintenance or there's a network issue. Try again in a few minutes or contact the administrator.";
        } else if (error.message.includes('API key') || error.message.includes('configuration')) {
          errorMessage = "Looks like the AI service isn't set up properly. The admin needs to configure the Google AI key. Let them know about this.";
        } else if (error.message.includes('quota') || error.message.includes('429')) {
          errorMessage = "We've hit our usage limit. Give it a few minutes and try again.";
        } else if (error.message.includes('404')) {
          errorMessage = "The chat service isn't available right now. Try again in a bit.";
        } else if (error.message.includes('413')) {
          errorMessage = "That image is too big. Try a smaller one, under 10 megabytes.";
        } else if (error.message.includes('400')) {
          errorMessage = "Something's wrong with your request. Make sure your image format is okay and try again.";
        }
      }
      
      setMessages(prev => 
        prev.map(msg => 
          msg.id === assistantMessageId 
            ? { ...msg, content: errorMessage }
            : msg
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="bg-primary text-primary-foreground p-3 rounded-t-lg flex items-center justify-between">
        <h2 className="text-base font-medium flex items-center gap-2 font-baskerville">
          <MessageCircle className="h-4 w-4" />
          River Pulse
        </h2>
        <Button
          onClick={startNewChat}
          size="sm"
          variant="ghost"
          className="text-primary-foreground hover:bg-primary-foreground/20 h-7 px-2"
          title="Start new chat"
        >
          <RotateCcw className="h-3.5 w-3.5 mr-1" />
          <span className="text-xs">New Chat</span>
        </Button>
      </div>
      
      <div 
        className={`flex-1 overflow-y-auto p-3 space-y-3 transition-colors text-sm ${
          isDragOver ? 'bg-blue-50 border-2 border-dashed border-blue-300' : ''
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isDragOver && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <ImageIcon className="h-10 w-10 mx-auto text-blue-500 mb-2" />
              <p className="text-blue-600 text-sm font-medium">Drop image here</p>
              <p className="text-xs text-blue-500">For symptom analysis</p>
            </div>
          </div>
        )}
        
        {!isDragOver && messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 ${
                msg.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground"
              }`}
            >
              {msg.image && (
                <div className="mb-2">
                  <img 
                    src={msg.image} 
                    alt="Shared image" 
                    className="max-w-full h-auto rounded border max-h-32 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => window.open(msg.image, '_blank')}
                  />
                  <p className="text-xs opacity-60 mt-1">📷 Click to enlarge</p>
                </div>
              )}
              <div className="text-xs whitespace-pre-wrap font-baskerville" style={{ 
                fontFeatureSettings: '"kern" 1, "liga" 1', 
                textRendering: 'optimizeLegibility',
                letterSpacing: '0.01em'
              }}>
                {msg.content}
              </div>
              <div className="flex items-center justify-between text-xs opacity-70 mt-1">
                <span>{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                {msg.role === "assistant" && (
                  <button
                    onClick={() => isSpeaking ? stopSpeaking() : speakText(msg.content)}
                    className="ml-2 hover:opacity-100 transition-opacity"
                    title={isSpeaking ? "Stop speaking" : "Listen to response"}
                  >
                    {isSpeaking ? (
                      <VolumeX className="h-3 w-3" />
                    ) : (
                      <Volume2 className="h-3 w-3" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-secondary text-secondary-foreground rounded-lg px-3 py-2 flex items-center gap-2">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span className="text-xs">
                {selectedImage ? "Analyzing..." : "Thinking..."}
              </span>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {imagePreview && (
        <div className="px-3 pb-2">
          <div className="bg-gray-50 rounded-lg p-2 border">
            <p className="text-xs text-gray-600 mb-2">📷 Image ready:</p>
            <div className="relative inline-block">
              <img 
                src={imagePreview} 
                alt="Preview" 
                className="max-h-20 rounded border shadow-sm"
              />
              <Button
                onClick={clearImage}
                size="sm"
                variant="destructive"
                className="absolute -top-1 -right-1 h-5 w-5 rounded-full p-0"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              💡 Will analyze for symptoms
            </p>
          </div>
        </div>
      )}

      <div className="border-t p-3">
        <div className="flex gap-2">
          <div className="flex-1 flex gap-2">
            <Button
              onClick={() => fileInputRef.current?.click()}
              size="sm"
              variant="outline"
              className="px-2"
            >
              <ImageIcon className="h-3 w-3" />
            </Button>
            <Button
              onClick={isListening ? stopListening : startListening}
              size="sm"
              variant={isListening ? "default" : "outline"}
              className="px-2"
              title={isListening ? "Stop listening" : "Start voice input"}
            >
              {isListening ? (
                <Mic className="h-3 w-3 animate-pulse" />
              ) : (
                <MicOff className="h-3 w-3" />
              )}
            </Button>
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type or click the mic to speak..."
              className="flex-1 text-sm font-baskerville"
              style={{ 
                fontFeatureSettings: '"kern" 1, "liga" 1', 
                textRendering: 'optimizeLegibility' 
              }}
              disabled={isLoading}
            />
          </div>
          <Button 
            onClick={handleSend} 
            size="sm"
            disabled={isLoading || (!input.trim() && !selectedImage)}
          >
            <Send className="h-3 w-3" />
          </Button>
        </div>
        
        <p className="mt-2 text-xs text-muted-foreground">
          Click the mic to speak or type. The chatbot will talk back to you with a human voice.
        </p>
      </div>
    </div>
  );
}