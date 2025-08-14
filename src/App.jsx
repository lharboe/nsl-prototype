import { useState, useRef, useEffect } from 'react'
import { gsap } from 'gsap'
import './App.css'

function App() {
  const [messages, setMessages] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [loadingState, setLoadingState] = useState('working') // 'working', 'completed'
  const [workStartTime, setWorkStartTime] = useState(null)
  const [streamingMessage, setStreamingMessage] = useState(null)
  const [hiddenMessageIds, setHiddenMessageIds] = useState(new Set())
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, streamingMessage])

  const streamAIResponse = (fullText) => {
    const words = fullText.split(' ')
    let currentIndex = 0
    
    // Create a ResizeObserver to watch the streaming message height changes
    let resizeObserver = null
    
    const streamInterval = setInterval(() => {
      if (currentIndex <= words.length) {
        const currentText = words.slice(0, currentIndex).join(' ')
        setStreamingMessage({
          id: Date.now() + 1,
          type: 'ai',
          text: currentText,
          words: words.slice(0, currentIndex),
          timestamp: new Date(),
          workDuration: 2,
          isStreaming: true
        })
        
        // Set up ResizeObserver after the first streaming message is created
        if (currentIndex === 1 && !resizeObserver) {
          setTimeout(() => {
            const streamingElement = document.querySelector('.streaming')
            if (streamingElement) {
              resizeObserver = new ResizeObserver((entries) => {
                for (const entry of entries) {
                  const newHeight = entry.contentRect.height
                  // Update backing layer height in real-time as AI message grows
                  const chatContainer = document.querySelector('.chat-container')
                  if (chatContainer) {
                    chatContainer.style.setProperty('--backing-layer-height', `${newHeight + 104}px`)
                  }
                }
              })
              resizeObserver.observe(streamingElement)
            }
          }, 50) // Small delay to ensure DOM is updated
        }
        
        currentIndex++
      } else {
        clearInterval(streamInterval)
        // Final message without streaming flag
        const finalMessage = {
          id: Date.now() + 1,
          type: 'ai',
          text: fullText,
          timestamp: new Date(),
          workDuration: 2
        }
        setMessages(prev => [...prev, finalMessage])
        setStreamingMessage(null)
        
        // Clean up ResizeObserver when streaming completes
        if (resizeObserver) {
          resizeObserver.disconnect()
          resizeObserver = null
        }
        
        // Measure and print the sum of AI message height + last user message height
        setTimeout(() => {
          const aiMessageElement = document.querySelector(`[data-message-id="${finalMessage.id}"]`)
          
          // Find the last user message more reliably
          const allUserMessages = document.querySelectorAll('.user-message')
          const lastUserMessageElement = allUserMessages[allUserMessages.length - 1]
          
          console.log('Debug - Found elements:', {
            aiMessage: aiMessageElement,
            userMessages: allUserMessages.length,
            lastUserMessage: lastUserMessageElement
          })
          
          if (aiMessageElement && lastUserMessageElement) {
            const aiHeight = aiMessageElement.offsetHeight
            const userHeight = lastUserMessageElement.offsetHeight
            const totalHeight = aiHeight + userHeight + 104
            console.log(`AI message height: ${aiHeight}px + User message height: ${userHeight}px = Total: ${totalHeight}px`)
            
            // Set the backing layer height to match the AI message height
            const chatContainer = document.querySelector('.chat-container')
            if (chatContainer) {
              chatContainer.style.setProperty('--backing-layer-height', `${aiHeight + 104}px`)
            }
          } else {
            console.log('Could not find one or both elements')
          }
        }, 100) // Small delay to ensure DOM is updated
        
        // No need to animate AI message appearance since words are already animating
      }
    }, 50) // Stream one word every 150ms
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!inputValue.trim()) return

    // Add user message
    const userMessage = {
      id: Date.now(),
      type: 'user',
      text: inputValue,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    
    // Store the user message ID to hide it later after loading completes
    const userMessageId = userMessage.id
    
    // Set up ResizeObserver to watch the user message height changes
    setTimeout(() => {
      const userMessageElement = document.querySelector(`[data-message-id="${userMessage.id}"]`)
      if (userMessageElement) {
        const userResizeObserver = new ResizeObserver((entries) => {
          for (const entry of entries) {
            const newHeight = entry.contentRect.height
            // Update backing layer height to match user message height
            const chatContainer = document.querySelector('.chat-container')
            if (chatContainer) {
              chatContainer.style.setProperty('--backing-layer-height', `${newHeight + 104}px`)
            }
          }
        })
        userResizeObserver.observe(userMessageElement)
        
        // Clean up user message ResizeObserver when AI starts responding
        setTimeout(() => {
          userResizeObserver.disconnect()
        }, 2000) // Clean up after 2s when AI starts
      }
    }, 50) // Small delay to ensure DOM is updated
    
    // Hide all previous AI response messages when a new user message is sent
    setHiddenMessageIds(prev => {
      const newSet = new Set(prev)
      // Add all AI message IDs to the hidden set
      messages.forEach(msg => {
        if (msg.type === 'ai') {
          newSet.add(msg.id)
        }
      })
      return newSet
    })
    


    // Show AI loading state
    setIsLoading(true)
    setLoadingState('working')
    setWorkStartTime(Date.now())
    
    // Set backing layer to match user message height when loading starts
    const chatContainer = document.querySelector('.chat-container')
    if (chatContainer) {
      const userMessageElement = document.querySelector(`[data-message-id="${userMessage.id}"]`)
      if (userMessageElement) {
        const userHeight = userMessageElement.offsetHeight
        chatContainer.style.setProperty('--backing-layer-height', `${userHeight + 104}px`)
      }
      chatContainer.style.setProperty('--backing-layer-opacity', '1')
    }
    
    // Simulate AI response after 2 seconds
    setTimeout(() => {
      // Hide the specific user message when loading completes and AI starts responding
      setHiddenMessageIds(prev => new Set([...prev, userMessageId]))
      
      const aiResponseText = "All done! I've completed the analysis and here are the results you requested."
      
      // Start streaming the response
      streamAIResponse(aiResponseText)
      
      // Transition to completed state and keep it persistent
      setLoadingState('completed')
    }, 2000)
  }

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      handleSubmit(e)
    }
  }

  return (
    <div className="chat-container">
      <div className="messages-container">
        {messages.map((message) => (
          <div
            key={message.id}
            data-message-id={message.id}
            className={`message ${message.type}-message`}
            style={{
              opacity: hiddenMessageIds.has(message.id) ? 0 : 1,
              transition: 'opacity 0.5s ease'
            }}
          >
            <div className="message-content">
              <div className="message-text">
                {message.type === 'ai' && message.words ? (
                  message.words.map((word, index) => (
                    <span 
                      key={index} 
                      className="word"
                      style={{ 
                        animationDelay: `${index * 0.05}s`,
                        opacity: 0,
                        animation: 'wordFadeIn 0.05s ease-out forwards'
                      }}
                    >
                      {word}
                    </span>
                  ))
                ) : (
                  message.text
                )}
              </div>
            </div>
          </div>
        ))}
        
        {/* Streaming message */}
        {streamingMessage && (
          <div
            data-message-id={streamingMessage.id}
            className={`message ${streamingMessage.type}-message streaming`}
          >
            <div className="message-content">
              <div className="message-text">
                {streamingMessage.words ? (
                  streamingMessage.words.map((word, index) => (
                    <span 
                      key={index} 
                      className="word"
                      style={{ 
                        animationDelay: `${index * 0.1}s`,
                        opacity: 0,
                        animation: 'wordFadeIn 0.5s ease-out forwards'
                      }}
                    >
                      {word}
                    </span>
                  ))
                ) : (
                  streamingMessage.text
                )}

              </div>
            </div>
          </div>
        )}
        
        {/* Single loading indicator that transitions between states */}
        {(isLoading || loadingState === 'completed') && (
          <div className="ai-loading">
            <div className={`loading-indicator ${loadingState === 'completed' ? 'completed' : 'working'}`}>
              {loadingState === 'completed' ? (
                <>
                  <div className="completion-checkmark">✓</div>
                  <span className="loading-text">Worked for 2s</span>
                </>
              ) : (
                <>
                  <div className="loading-spinner"></div>
                  <span className="loading-text">Working…</span>
                </>
              )}
            </div>
            
            {/* Action buttons only show when completed */}
            {loadingState === 'completed' && (
              <div className="completion-actions">
                <button className="action-pill">Undo This</button>
                <button className="action-pill">Like</button>
                <button className="action-pill">Dislike</button>
              </div>
            )}
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>
      
      <form onSubmit={handleSubmit} className="input-form">
        <div className="input-container">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Type your message here..."
            className="message-input"
          />
          <button 
            type="submit" 
            className="send-button"
            disabled={!inputValue.trim() || isLoading}
          >
            Send
          </button>
        </div>
      </form>
    </div>
  )
}

export default App
