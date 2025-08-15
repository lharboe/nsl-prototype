import { useState, useRef, useEffect } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import './App.css'

gsap.registerPlugin(useGSAP)

const ChatFooter = ({ state }) => {
  const actionButtonsRef = useRef(null)

  // Animate pills when entering idle
  useGSAP(
    () => {
      if (state !== 'idle' || !actionButtonsRef.current) return

      // target only the pills inside this footer instance
      const pills = gsap.utils.toArray('.action-pill')

      // ensure a clean starting point (avoid relying on arbitrary timeouts)
      gsap.set(pills, { opacity: 0, y: 8 })

      gsap.to(pills, {
        opacity: 1,
        y: 0,
        duration: 0.8,
        ease: 'circ.out',
        stagger: 0.15
      })
    },
    {
      scope: actionButtonsRef,
      dependencies: [state],
      revertOnUpdate: true // auto-clean if state flips again
    }
  )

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
        <div className="completion-actions" ref={actionButtonsRef}>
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
  const [isToolbarExpanded, setIsToolbarExpanded] = useState(true)
  const [isContentVisible, setIsContentVisible] = useState(false)
  const [lastUserMessageId, setLastUserMessageId] = useState(null)
  const [footerState, setFooterState] = useState('hidden') // 'hidden', 'working', 'idle'
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const chatHUDRef = useRef(null)
  
  // Animation timeline refs
  const tlScrimToUser = useRef(null)
  const tlToolbarBounce = useRef(null)

  // dynamic targets for scrim tween
// dynamic targets resolved at play-time
const targetScrimHeightRef = useRef(200) // default; will be updated before play
const targetScrimWidthRef = useRef(500)  // default; will be updated before play

// --- single animation scope & paused timelines ---
const { contextSafe } = useGSAP(() => {

    // Scrim adjusts to whatever height/width we set before play
    tlScrimToUser.current = gsap
      .timeline({ paused: true })
      .to('.chat-scrim', {
        height: () => `${targetScrimHeightRef.current}px`,
        width: () => `${targetScrimWidthRef.current}px`,
        duration: 0.8,
        ease: 'elastic.out(1, 1.5)'
      })

    // Toolbar bounce flourish (expand-only by default)
    tlToolbarBounce.current = gsap
      .timeline({ paused: true })
      .to('.toolbar-item', {
        y: -20,
        scale: 1.1,
        duration: 0.3,
        ease: 'back.out(1.7)',
        stagger: 0.1
      })
      .to('.toolbar-item', {
        y: 0,
        scale: 1,
        duration: 0.2,
        ease: 'power2.out'
      })
  },
  { scope: chatHUDRef }
)

// Animate the newest user message from the input field into place
// Exact match of the old ref-callback animation for new user messages
// Master timeline: animate new user message AND scrim in perfect sync
// Build/Play a fresh master timeline per new user message (scrim + message together)
useGSAP(
  () => {
    if (!lastUserMessageId) return
    const scope = chatHUDRef.current
    if (!scope) return

    const el = scope.querySelector(
      `[data-message-id="${lastUserMessageId}"].user-message`
    )
    if (!el || el.dataset.animated === 'true') return
    el.dataset.animated = 'true'

    // From input center → message center
    const inputEl = inputRef.current
    const msgRect = el.getBoundingClientRect()
    const inpRect = inputEl ? inputEl.getBoundingClientRect() : msgRect
    const startX = (inpRect.left + inpRect.width / 2) - (msgRect.left + msgRect.width / 2)
    const startY = (inpRect.top + inpRect.height / 2) - (msgRect.top + msgRect.height / 2)

    // Prime first frame to match your old behavior
    const messageContent = el.querySelector('.message-content')

    
    if (messageContent) {
      messageContent.style.width = '100%'
      messageContent.style.transition = 'none'
    }

    const scrimEl = scope.querySelector('.chat-scrim')
    if (!scrimEl) return

    // Measure targets
    const userHeight = el.offsetHeight || el.getBoundingClientRect().height
    const targetHeight = Math.round(userHeight + 104)

    // (optional) keep current width; or set a fixed width if you prefer
    const targetWidth = 500

    // One master timeline so everything starts together
// ...inside your existing master timeline effect (the one triggered by lastUserMessageId)

const tl = gsap.timeline()

// 1) Scrim anim (unchanged)
tl.to(scrimEl, {
  height: targetHeight,
  width: targetWidth,
  duration: 0.8,
  opacity: 1,
  ease: 'elastic.out(2,0.9)'
}, 1)

// 2) Message enter (unchanged)
tl.fromTo(el, {x: startX, y: startY, opacity: 0}, {
  x: 0,
  y: 0,
  opacity: 1,
  duration: 0.8,
  ease: 'elastic.out(1,1.5)'
}, 0)

if (messageContent) {
  tl.to(messageContent, {
    width: 'auto',
    duration: 0.6,
    ease: 'elastic.out(1,5)',
    onComplete: () => gsap.set(messageContent, { clearProps: 'width,transition' })
  }, 0)
}

// 4) NEW: old AI messages exit, staggered, in the same timeline
const oldAIs = gsap.utils.toArray(
  scope.querySelectorAll('.message.ai-message:not(.streaming)')
)

// If you need to exclude a specific AI (e.g., the very last one you’ll handle elsewhere),
// filter here, e.g. by dataset or a class you set.
if (oldAIs.length) {
  tl.fromTo(
    oldAIs,
    { y: 50, autoAlpha: 1 },
    {
      y: -50,
      autoAlpha: 0,
      duration: 0.8,                // match user message duration
      ease: 'elastic.out(1,1.5)',   // match user message ease
      stagger: 0.1,                 // slight cascade
      onComplete: function () {
        // const el = this.targets()[0]
        // if (el && el.parentNode) {
        //   el.parentNode.removeChild(el)
        // }
      }
    },
    0 // start at the same time as the message/scrim
  )
}

  },
  { scope: chatHUDRef, dependencies: [lastUserMessageId] }
)


// Build-and-play a fresh close timeline (scrim → 0/20, last AI → fade out)
const closeChat = contextSafe(() => {
  const scope = chatHUDRef.current
  if (!scope) return

  const scrimEl = scope.querySelector('.chat-scrim')
  const lastAI = scope.querySelector('.message.ai-message:not(.streaming):last-of-type')

  const tl = gsap.timeline()

  // Fade the last AI response (if any)
  if (lastAI) {
    tl.to(lastAI, {
      autoAlpha: 0,
      y: -10,
      duration: 0.25,
      ease: 'power2.out'
    }, 0)
  }

  // Collapse the scrim to tiny chip
  if (scrimEl) {
    tl.to(scrimEl, {
      height: 0,
      width: 20,
      duration: 0.2,
      ease: 'power2.in'
    }, 0)
    tl.to(scrimEl, {
      opacity: 0,
      duration: 0.4,
      ease: 'power2.in'
    }, 0)
  }

  // (Optional) when closed, update UI state
  tl.add(() => {
    setFooterState('hidden')
    setIsToolbarExpanded(false)
    // If you hide the HUD content on close:
    setIsContentVisible(false)
  })
})



  // Get recent messages for the HUD - show more conversation history
  const getRecentMessages = () => {
    const recentMessages = []
    
    // Get all messages, but limit to last 6 to keep HUD manageable
    const allMessages = [...messages]
    const lastMessages = allMessages.slice(-6)
    
    // Add the last few messages to show conversation flow
    recentMessages.push(...lastMessages)
    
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
                    
                    if (currentHeight !== lastHeight && messageContentElement) {
                        // Animate both elements simultaneously using a timeline
                        const chatScrim = document.querySelector('.chat-scrim')
                        if (chatScrim) {
                          const tl = gsap.timeline()
                          tl.to(messageContentElement, {
                            height: currentHeight,
                            duration: 0.2,
                            ease: "power2.out"
                          })
                          .to(chatScrim, {
                            height: currentHeight + 104,
                            duration: 0.2,
                            ease: "power2.out"
                          }, "<") // Start at the same time as the first animation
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

          const scope = chatHUDRef.current
          console.log('scope', scope)

          if (scope && lastUserMessageId) {
            const allUserMessages = scope.querySelectorAll('.user-message')
            console.log('Found user messages to fade out:', allUserMessages.length)
            allUserMessages.forEach((userEl, index) => {
              console.log(`Fading out user message ${index}:`, userEl)
              // Add a class to mark as hidden and use GSAP for smooth animation
              userEl.classList.add('user-message-hidden')
              gsap.to(userEl, {
                autoAlpha: 0,
                duration: 0.5,
                ease: 'power1.out',
                onComplete: () => console.log(`User message ${index} fade out complete`)
              })
            })
          }
          
          // Set footer to idle state when streaming is completely finished
          setFooterState('idle')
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
    // setIsContentVisible(true)
    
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
    
    // Simulate AI response after 3.5 seconds (2.5s + 1s delay)
    setTimeout(() => {
      // Don't hide user message yet - wait until AI response actually starts
      
      // Add 1 second delay after loading appears before starting the response
      setTimeout(() => {
        const aiResponseText = "All done! I've completed the analysis and here are the results you requested. Hello how are you? My name is billy bob and I'm an AI and I love life and living every day to the fullest."
        
        // Hide the user message when AI response actually starts
        
        // Start streaming the response
        streamAIResponse(aiResponseText)
        
        // Don't set loading state to completed yet - keep it working until streaming finishes
        // setLoadingState('completed')
        
        // Footer stays 'working' during streaming - will change to 'idle' when streaming completes
        // setFooterState('idle') - REMOVED: This was too early!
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
    <div className={`chat-container ${isToolbarExpanded ? 'toolbar-expanded' : ''} ${isContentVisible ? 'content-visible' : ''}`} ref={chatHUDRef}>
      {/* Chat Scrim - backing layer */}
      <div className="chat-scrim"></div>
      
      {/* Close Button Container */}
      <div className="close-button-container">
        <button className="close-button"  onClick={closeChat}>
          ×
        </button>
      </div>
    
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
