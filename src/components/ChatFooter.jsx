import { useRef, useEffect, useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import './ChatFooter.css'

const ChatFooter = ({ state, onLoadingStart, onLoadingComplete, onHide }) => {
  const actionButtonsRef = useRef(null)
  const previousStateRef = useRef(state)
  const [workingText, setWorkingText] = useState('Working...')

  // Handle loading state changes and trigger parent callbacks
  useEffect(() => {
    // Log state changes for debugging
    console.log(`Footer state changed: ${previousStateRef.current} → ${state}`)
    
    if (state === 'working' && onLoadingStart) {
      onLoadingStart()
    } else if (state === 'idle' && onLoadingComplete) {
      onLoadingComplete()
    }
    
    // Update previous state after callbacks
    previousStateRef.current = state
  }, [state, onLoadingStart, onLoadingComplete])

  // Cycle through working phrases when in working state
  useEffect(() => {
    if (state === 'working') {
      const phrases = ['Working...', 'Thinking...', 'Putting it all together...']
      let currentIndex = 0
      
      const interval = setInterval(() => {
        currentIndex = (currentIndex + 1) % phrases.length
        setWorkingText(phrases[currentIndex])
      }, 1000)
      
      return () => clearInterval(interval)
    } else {
      // Reset to first phrase when not working
      setWorkingText('Working...')
    }
  }, [state])

  // WORKING to IDLE
  useGSAP(
    () => {
    if (state === 'idle' && previousStateRef.current === 'working') {

      // target only the pills inside this footer instance
      const pills = gsap.utils.toArray('.action-pill')

      // ensure a clean starting point (avoid relying on arbitrary timeouts)
      gsap.set(pills, { opacity: 0, y: 0, filter: 'blur(4px)' })

      gsap.to(pills, {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        duration: 0.8,
        ease: 'circ.out',
        stagger: 0.15
      })
    }
    },
    {
      dependencies: [state]
    }
  )

  // HIDDEN to WORKING
  useGSAP(
    () => {
      if (state === 'working' && previousStateRef.current === 'hidden') {
        // Hidden → Working: Bounce in with scale and opacity
   
        
        gsap.fromTo('.chat-footer', 
          { 
            opacity: 0, 
            height: 0,
            y: 20, 
          },
          { 
            opacity: 1, 
            height: 'auto',
            y: 0, 
            x: 2,
            duration: 1,
            ease: 'elastic.out(1,0.9)'
          }
        )
      }
    },
    { dependencies: [state] }
  )


  // IDLE to WORKING
  useGSAP(
    () => {
      if (state === 'working' && previousStateRef.current === 'idle') {
        // We're transitioning from idle to working - animate pills out first
        
        const pills = gsap.utils.toArray('.action-pill')
        if (pills.length > 0) {
          gsap.to(pills, {
            opacity: 0,
            y: -10,
            filter: 'blur(4px)',
            duration: 5.3,
            ease: 'power2.in',
            stagger: 0.05
          })
        }
      }
    },
    { dependencies: [state] }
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
            <span className="loading-text">{workingText}</span>
          </>
        )}
      </div>

      {/* Action buttons only show when idle */}
      {state === 'idle' && (
        <div className="completion-actions" ref={actionButtonsRef}>
          <button className="action-pill">Undo This</button>
          <button className="action-pill">Like</button>
          <button className="action-pill">Dislike</button>
          <button className="action-pill" onClick={onHide}>Hide</button>
        </div>
      )}
    </div>
  )
}

export default ChatFooter
