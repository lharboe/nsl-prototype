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
  const [isToolbarExpanded, setIsToolbarExpanded] = useState(true)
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
        
        // Hide toolbar when AI finishes responding
        setIsToolbarExpanded(false)
        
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
            
            // Second adjustment: Set backing layer height to AI message height only
            const chatContainer = document.querySelector('.chat-container')
            if (chatContainer) {
              chatContainer.style.setProperty('--backing-layer-height', `${aiHeight + 104}px`)
              console.log(`Second adjustment - AI message height: ${aiHeight}px + 104px = ${aiHeight + 104}px`)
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
    
    // Hide toolbar when user sends message
    setIsToolbarExpanded(false)
    
    // Store the user message ID to hide it later after loading completes
    const userMessageId = userMessage.id
    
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
    
    // First adjustment: Set backing layer height to user message height
    setTimeout(() => {
      const userMessageElement = document.querySelector(`[data-message-id="${userMessage.id}"]`)
      if (userMessageElement) {
        const userHeight = userMessageElement.offsetHeight
        const chatContainer = document.querySelector('.chat-container')
        if (chatContainer) {
          chatContainer.style.setProperty('--backing-layer-height', `${userHeight + 104}px`)
          console.log(`First adjustment - User message height: ${userHeight}px + 104px = ${userHeight + 104}px`)
        }
      }
    }, 100) // Small delay to ensure DOM is updated
    


    // Show AI loading state
    setIsLoading(true)
    setLoadingState('working')
    setWorkStartTime(Date.now())
    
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
        
        {/* Persistent completion state */}
        {loadingState === 'completed' && (
          <div className="ai-loading">
            <div className="loading-indicator completed">
              <div className="completion-checkmark">✓</div>
              <span className="loading-text">Worked for 2s</span>
            </div>
          </div>
        )}
        
        {/* Working state only shows when actually working */}
        {isLoading && loadingState === 'working' && (
          <div className="ai-loading">
            <div className="loading-indicator working">
              <div className="loading-spinner"></div>
              <span className="loading-text">Working…</span>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>
      
      {/* Chat Toolbar */}
      <div 
        className={`chat-toolbar ${isToolbarExpanded ? 'expanded' : 'collapsed'}`} 
        onClick={() => {
          const newExpandedState = !isToolbarExpanded
          setIsToolbarExpanded(newExpandedState)
          
          // GSAP bounce animation when expanding
          if (newExpandedState) {
            const toolbarItems = document.querySelectorAll('.toolbar-item')
            const tl = gsap.timeline()
            
            // Create staggered bounce for each item with bounce then settle in arc
            toolbarItems.forEach((item, index) => {
              const totalItems = toolbarItems.length
              const normalizedIndex = index / (totalItems - 1)
              
              // Bounce height
              const bounceHeight = 25
              const y = -bounceHeight * (1 - Math.pow(2 * normalizedIndex - 1, 2)) - 20
              
              // Final arc position (subtle)
              const arcHeight = 8
              const finalY = -arcHeight * (1 - Math.pow(2 * normalizedIndex - 1, 2))
              
              tl.to(item, 0.02, {
                transformOrigin: "50% 100%",
                scaleY: 1,
                yoyo: true,
                repeat: 1
              }, index * 0.05)
              .to(item, 0.15, {
                y: y, // Bounce in arc
                ease: "circ.out",
                yoyo: true,
                repeat: 1
              }, index * 0.05)
              .to(item, 0.2, {
                y: finalY, // Settle in subtle arc
                ease: "power2.out"
              }, index * 0.05 + 0.3) // Start after bounce completes
            })
          }
        }}
      >
        <div className="toolbar-item"><span className="item-label">🎨</span></div>
        <div className="toolbar-item"><span className="item-label">✏️</span></div>
        <div className="toolbar-item"><span className="item-label">🔍</span></div>
        <div className="toolbar-item"><span className="item-label">💾</span></div>
        <div className="toolbar-item"><span className="item-label">⚙️</span></div>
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
