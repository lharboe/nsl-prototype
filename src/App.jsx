import { useState, useRef, useEffect } from 'react'
import { gsap } from 'gsap'
import './App.css'

// ChatFooter component with three states
const ChatFooter = ({ state }) => {
  if (state === 'hidden') return null
  
  return (
    <div className={`chat-footer ${state}`}>
      <div className="loading-indicator">
        {state === 'idle' ? (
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
      
      {/* Action buttons only show when idle */}
      {state === 'idle' && (
        <div className="completion-actions">
          <button className="action-pill">Undo This</button>
          <button className="action-pill">Like</button>
          <button className="action-pill">Dislike</button>
        </div>
      )}
    </div>
  )
}

function App() {
  const [messages, setMessages] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [loadingState, setLoadingState] = useState('working') // 'working', 'completed'
  const [streamingMessage, setStreamingMessage] = useState(null)
  const [hiddenMessageIds, setHiddenMessageIds] = useState(new Set())
  const [isToolbarExpanded, setIsToolbarExpanded] = useState(true)
  const [isContentVisible, setIsContentVisible] = useState(false)
  const [lastUserMessageId, setLastUserMessageId] = useState(null)
  const [footerState, setFooterState] = useState('hidden') // 'hidden', 'working', 'idle'
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, streamingMessage])

  // Get the most recent user and AI messages for the HUD
  const getRecentMessages = () => {
    const recentMessages = []
    
    // Get the most recent user message
    const userMessages = messages.filter(msg => msg.type === 'user')
    if (userMessages.length > 0) {
      const lastUserMessage = userMessages[userMessages.length - 1]
      recentMessages.push(lastUserMessage)
      
      // Only show AI message if it's newer than the last user message
      const aiMessages = messages.filter(msg => msg.type === 'ai')
      if (aiMessages.length > 0) {
        const lastAIMessage = aiMessages[aiMessages.length - 1]
        // Only show AI message if it came after the last user message
        if (lastAIMessage.timestamp > lastUserMessage.timestamp) {
          recentMessages.push(lastAIMessage)
        }
      }
    }
    
    return recentMessages
  }

  const streamAIResponse = (fullText) => {
    const words = fullText.split(' ')
    let currentIndex = 0
    
    // Create a ResizeObserver to watch the streaming message height changes
    let resizeObserver = null
    
    const streamInterval = setInterval(() => {
      if (currentIndex <= words.length) {
        const currentText = words.slice(0, currentIndex).join(' ')
        
        // Update the existing streaming message instead of creating a new one
        setStreamingMessage(prev => prev ? {
          ...prev,
          text: currentText,
          words: words.slice(0, currentIndex),
          isStreaming: true,
          isInitial: false // Remove initial flag when streaming starts
        } : null)
        
        // Set initial height to 0 immediately when first word appears
        if (currentIndex === 1) {
          // Use setTimeout to ensure DOM is updated after setStreamingMessage
          setTimeout(() => {
            const streamingElement = document.querySelector('.streaming')
            if (streamingElement) {
              const messageContentElement = streamingElement.querySelector('.message-content')
              if (messageContentElement) {
                // Set initial height to 0 immediately
                messageContentElement.style.height = '0px'
                
                // Force a reflow to ensure the height is applied
                messageContentElement.offsetHeight
              }
            }
          }, 0) // Use 0 delay to run as soon as possible after DOM update
        }
        
        // Set up ResizeObserver after the first streaming message is created
        if (currentIndex === 1 && !resizeObserver) {
          setTimeout(() => {
            const streamingElement = document.querySelector('.streaming')
            if (streamingElement) {
              const messageContentElement = streamingElement.querySelector('.message-content')
              if (messageContentElement) {
                // Animate to one line height
                const lineHeight = parseInt(window.getComputedStyle(messageContentElement).lineHeight) || 24
                gsap.to(messageContentElement, {
                  height: lineHeight,
                  duration: 0.2,
                  ease: "power2.out",
                  onComplete: () => {
                    // Reset to auto height after animation
                    // messageContentElement.style.height = 'auto'
                    // messageContentElement.style.overflow = 'visible'
                  }
                })
              }
              
              const messageTextElement = streamingElement.querySelector('.message-text')
              if (messageTextElement) {
                let lastHeight = 0
                resizeObserver = new ResizeObserver((entries) => {
                  for (const entry of entries) {
                    const currentHeight = entry.contentRect.height
                    const messageContentElement = streamingElement.querySelector('.message-content')
                    
                    console.log('ResizeObserver:', { currentHeight, lastHeight, willAnimate: currentHeight !== lastHeight })
                    
                    // Animate message-content height when message-text height changes
                    if (currentHeight !== lastHeight && messageContentElement) {
                      // Animate the message-content height smoothly
                      gsap.to(messageContentElement, {
                        height: currentHeight,
                        duration: 0.2,
                        ease: "power2.out"
                      })
                      
                      // Update backing layer height to match the new height
                      const chatContainer = document.querySelector('.chat-container')
                      if (chatContainer) {
                        chatContainer.style.setProperty('--backing-layer-height', `${currentHeight + 104}px`)
                      }
                      
                      lastHeight = currentHeight
                    }
                  }
                })
                resizeObserver.observe(messageTextElement)
              }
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
        // Instead of immediately setting streamingMessage to null
        setTimeout(() => {
          setMessages(prev => [...prev, finalMessage])

          setStreamingMessage(null)
          
          // Now set loading state to completed since streaming is finished
          setLoadingState('completed')
        }, 1000) // Small delay to allow smooth transition
        
        // Clean up ResizeObserver when streaming completes
        if (resizeObserver) {
          resizeObserver.disconnect()
          resizeObserver = null
        }
        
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
    
    // Set the last user message ID for animation
    setLastUserMessageId(userMessage.id)
    
    // Show content when user sends message
    setIsContentVisible(true)
    
    // Animate backing layer height and width when showing content
    setTimeout(() => {
      const chatContainer = document.querySelector('.chat-container')
      if (chatContainer) {
        // Reset to full height and width after content becomes visible
        chatContainer.style.setProperty('--backing-layer-height', '100vh')
        chatContainer.style.setProperty('--backing-layer-width', '500px')
      }
    }, 100) // Small delay to ensure content is visible first
    
    // Hide toolbar when user sends message
    setIsToolbarExpanded(false)
    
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

    // Show AI loading state immediately with user message
    setIsLoading(true)
    setLoadingState('working')
    setFooterState('working') // Show working state in footer
    
    // Create AI message container immediately
    const aiMessageContainer = {
      id: Date.now() + 1,
      type: 'ai',
      text: '',
      timestamp: new Date(),
      isInitial: true // Flag to indicate this is the initial container
    }
    setStreamingMessage(aiMessageContainer)
    
    // Set backing layer to match user message height immediately
    const chatContainer = document.querySelector('.chat-container')
    if (chatContainer) {
      const userMessageElement = document.querySelector(`[data-message-id="${userMessage.id}"]`)
      if (userMessageElement) {
        const userHeight = userMessageElement.offsetHeight
        chatContainer.style.setProperty('--backing-layer-height', `${userHeight + 104}px`)
      }
      chatContainer.style.setProperty('--backing-layer-opacity', '1')
    }

    // Simulate AI response after 3.5 seconds (2.5s + 1s delay)
    setTimeout(() => {
      // Don't hide user message yet - wait until AI response actually starts
      
      // Add 1 second delay after loading appears before starting the response
      setTimeout(() => {
        const aiResponseText = "All done! I've completed the analysis and here are the results you requested. Hello how are you? My name is billy bob and I'm an AI and I love life and living every day to the fullest."
        
        // Hide the user message when AI response actually starts
        setHiddenMessageIds(prev => new Set([...prev, userMessageId]))
        
        // Start streaming the response
        streamAIResponse(aiResponseText)
        
        // Don't set loading state to completed yet - keep it working until streaming finishes
        // setLoadingState('completed')
        
        // Set footer to idle state when streaming completes
        setFooterState('idle')
      }, 1000) // 1 second delay after loading appears
      
    }, 2500) // 2.5 second delay before starting the 1 second countdown
  }

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      handleSubmit(e)
    }
  }

  // Handle clicks outside toolbar to collapse it
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isToolbarExpanded) {
        const toolbar = document.querySelector('.chat-toolbar')
        const inputContainer = document.querySelector('.input-container')
        
        // Check if click is outside toolbar and not on input container
        if (toolbar && !toolbar.contains(event.target) && 
            inputContainer && !inputContainer.contains(event.target)) {
          setIsToolbarExpanded(false)
        }
      }
    }

    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [isToolbarExpanded])

  return (
    <div className={`chat-container ${isToolbarExpanded ? 'toolbar-expanded' : ''} ${isContentVisible ? 'content-visible' : ''}`}>
      {/* Close Button Container */}
      {isContentVisible && (
        <div className="close-button-container">
          <button className="close-button" onClick={() => {
            // Animate backing layer to 20px height and 200px width before hiding content
            const chatContainer = document.querySelector('.chat-container')
            if (chatContainer) {
              chatContainer.style.setProperty('--backing-layer-height', '20px')
              chatContainer.style.setProperty('--backing-layer-width', '200px')
              // Wait for animation to complete, then hide content
              setTimeout(() => {
                setIsContentVisible(false)
              }, 300) // Match the CSS transition duration
            }
          }}>
            ×
          </button>
        </div>
      )}
      
      {/* Hidden transcript container - contains full chat history */}
      {/* 
      <div className="transcript-container">
        {messages.map((message) => (
          <div
            key={message.id}
            data-message-id={message.id}
            className={`message ${message.type}-message`}
            style={{
              opacity: hiddenMessageIds.has(message.id) ? 0 : 1,
              transition: 'opacity 0.5s ease'
            }}
            ref={(el) => {
              // Animate user messages that are newly added
              if (el && message.type === 'user' && message.id === lastUserMessageId) {
                // Set initial state immediately
                el.style.transform = 'translateY(100vh)'
                el.style.opacity = '0'
                
                // Animate to final state
                requestAnimationFrame(() => {
                  gsap.to(el, {
                    y: 0,
                    opacity: 1,
                    duration: 0.6,
                    ease: "power2.out"
                  })
                })
              }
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
        
        <div ref={messagesEndRef} />
      </div>
      */}

      {/* Chat HUD container - shows only recent messages and loading state */}
      <div className="chat-hud-container">
        {/* Show only the most recent user and AI messages */}
        {getRecentMessages().map((message) => (
          <div
            key={`hud-${message.id}`}
            data-message-id={message.id}
            className={`message ${message.type}-message`}
            style={{
              opacity: hiddenMessageIds.has(message.id) ? 0 : 1,
              transition: 'opacity 0.5s ease'
            }}
            ref={(el) => {
              // Animate user messages that are newly added
              if (el && message.type === 'user' && message.id === lastUserMessageId && !el.dataset.animated) {
                // Mark this element as animated to prevent re-animation
                el.dataset.animated = 'true'
                
                // Get the input field position to start animation from there
                const inputField = inputRef.current
                let startX = 0
                let startY = 0
                
                if (inputField) {
                  const inputRect = inputField.getBoundingClientRect()
                  const messageRect = el.getBoundingClientRect()
                  
                  // Calculate the center of the input field relative to the message position
                  startX = (inputRect.left + inputRect.width / 2) - (messageRect.left + messageRect.width / 2)
                  startY = (inputRect.top + inputRect.height / 2) - (messageRect.top + messageRect.height / 2)
                }
                
                // Set initial state immediately
                el.style.transform = `translate(${startX}px, ${startY}px)`
                el.style.opacity = '0'
                
                // Find the message-content element and set initial width
                const messageContent = el.querySelector('.message-content')
                if (messageContent) {
                  messageContent.style.width = '100%'
                  messageContent.style.transition = 'none'
                }
                
                // Animate to final state
                requestAnimationFrame(() => {
                  gsap.to(el, {
                    x: 0,
                    y: 0,
                    opacity: 1,
                    duration: 0.8,
                    ease: "elastic.out(1,1.5)"
                  })
                  
                  // Animate the message-content width to natural size
                  if (messageContent) {
                    gsap.to(messageContent, {
                      width: 'auto',
                      duration: 0.6,
                      ease: "elastic.out(1,5)"
                    })
                  }
                })
              }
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
        
        {/* Streaming message in HUD */}
        {streamingMessage && (
          <div
            data-message-id={streamingMessage.id}
            className={`message ${streamingMessage.type}-message streaming`}
          >
            <div 
              className="message-content"
              style={{
                height: streamingMessage.isInitial ? '0px' : '0px',
                overflow: streamingMessage.isInitial ? 'hidden' : 'visible'
              }}
            >
              <div className="message-text">
                {streamingMessage.words && streamingMessage.words.length > 0 ? (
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
                ) : streamingMessage.text ? (
                  streamingMessage.text
                ) : null}
              </div>
            </div>
          </div>
        )}
        
        {/* Chat footer - shows loading state and completion actions */}
        <ChatFooter 
          state={footerState} 
        />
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
            placeholder="Ask me anything"
            className="message-input"
          />
          <button 
            type="submit" 
            className="send-button"
            disabled={!inputValue.trim() || isLoading}
          >
            <svg width="12" height="14" viewBox="0 0 12 14" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M11.5412 6.04805C11.8334 5.70276 11.8112 5.19641 11.5039 4.87764L11.4387 4.81612L6.5637 0.691116C6.23792 0.415461 5.76008 0.415461 5.4343 0.691116L0.559304 4.81612C0.190985 5.12783 0.145078 5.67969 0.456765 6.04805C0.76848 6.41637 1.32034 6.46228 1.6887 6.15059L5.12522 3.24287V12.9834C5.12522 13.4659 5.51646 13.8571 5.999 13.8571C6.48156 13.8571 6.87278 13.4659 6.87278 12.9834V3.24287L10.3093 6.15059L10.3811 6.20479C10.7463 6.45496 11.2491 6.39325 11.5412 6.04805Z" fill="white" />
            </svg>
          </button>
        </div>
      </form>
    </div>
  )
}

export default App
