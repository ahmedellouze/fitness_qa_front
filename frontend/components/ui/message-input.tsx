"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Send, Clock, Paperclip } from "lucide-react"
import { FileUpload } from "@/components/ui/file-upload"

interface MessageInputProps {
  placeholder?: string
  disabled?: boolean
  disabledReason?: string
  onSendMessage?: (message: string, files: File[]) => void
  className?: string
}

export function MessageInput({
  placeholder = "Tapez votre message...",
  disabled = false,
  disabledReason,
  onSendMessage,
  className = ""
}: MessageInputProps) {
  const [message, setMessage] = useState("")
  const [attachedFiles, setAttachedFiles] = useState<File[]>([])

  const handleSend = () => {
    const trimmedMessage = message.trim()
    if ((trimmedMessage || attachedFiles.length > 0) && onSendMessage && !disabled) {
      onSendMessage(trimmedMessage, attachedFiles)
      setMessage("")
      setAttachedFiles([])
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !disabled) {
      handleSend()
    }
  }

  return (
    <div className={`border-t border-gray-200 px-6 py-4 bg-white ${className}`}>
      <div className="max-w-4xl mx-auto space-y-2">
        {/* Upload de fichiers */}
        {!disabled && (
          <FileUpload
            onFilesChange={setAttachedFiles}
            maxFiles={3}
            maxSize={5}
          />
        )}

        {/* Message d'attente */}
        {disabled && disabledReason && (
          <div className="flex items-center gap-2 text-sm text-orange-600 bg-orange-50 border border-orange-200 rounded-md px-3 py-2">
            <Clock className="w-4 h-4" />
            <span>{disabledReason}</span>
          </div>
        )}

        {/* Input zone */}
        <div className="flex gap-2">
          <Input
            placeholder={placeholder}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            disabled={disabled}
            className={`flex-1 ${disabled ? 'opacity-50 cursor-not-allowed bg-gray-50' : ''}`}
            onKeyPress={handleKeyPress}
          />
          <Button
            className={`bg-blue-500 hover:bg-blue-600 ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            size="icon"
            disabled={disabled || (!message.trim() && attachedFiles.length === 0)}
            onClick={handleSend}
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

export default MessageInput
